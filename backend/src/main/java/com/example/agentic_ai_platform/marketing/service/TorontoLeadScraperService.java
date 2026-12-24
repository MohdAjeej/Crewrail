package com.example.agentic_ai_platform.marketing.service;

import com.example.agentic_ai_platform.marketing.entity.LeadScraperConfig;
import com.example.agentic_ai_platform.marketing.entity.MarketingLead;
import com.example.agentic_ai_platform.marketing.entity.MarketingLeadCategory;
import com.example.agentic_ai_platform.marketing.entity.MarketingLeadChannel;
import com.example.agentic_ai_platform.marketing.entity.ScrapedLead;
import com.example.agentic_ai_platform.marketing.repository.LeadScraperConfigRepository;
import com.example.agentic_ai_platform.marketing.repository.MarketingLeadCategoryRepository;
import com.example.agentic_ai_platform.marketing.repository.MarketingLeadChannelRepository;
import com.example.agentic_ai_platform.marketing.repository.MarketingLeadRepository;
import com.example.agentic_ai_platform.marketing.repository.ScrapedLeadRepository;
import com.example.agentic_ai_platform.marketing.serviceimpl.GroqContentGenerator;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * Option A Real Estate Lead Finder:
 * Collects live public buyer/renter intent signals from Toronto Reddit communities + SerpAPI Google search,
 * classifies 1BHK/2BHK/3BHK & Buy/Rent intent via Groq AI (+ regex fallback), and saves directly into CRM Leads.
 */
@Service
public class TorontoLeadScraperService {

    private static final Logger log = LoggerFactory.getLogger(TorontoLeadScraperService.class);

    public static final UUID K12_AR_VR_TENANT_ID = UUID.fromString("22222222-2222-2222-2222-222222222203");
    private static final String O2I_SITE_URL = "https://o2i.tech/";
    private static final String O2I_FALLBACK_PROFILE =
            "Oxygen to Innovation (https://o2i.tech/) builds hands-on K-12 AR/VR Classroom Labs, Virtual Reality Course Junior, "
            + "AI & App-Based Robotics Labs, DIY IoT & 3D Printing Kits aligned with NEP 2020 & Atal Tinkering Labs (ATL) for CBSE/ICSE/IB schools.";

    private static final Pattern EMAIL_RX = Pattern.compile("[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}");
    private static final Pattern PHONE_RX = Pattern.compile("(?:\\+?1[-.\\s]?)?\\(?\\d{3}\\)?[-.\\s]\\d{3}[-.\\s]\\d{4}|\\b(?:416|647|437|905|289|365|519|613|226|705)[-.\\s]?\\d{3}[-.\\s]?\\d{4}\\b");
    private static final Pattern K12_PHONE_RX = Pattern.compile("(?:\\+?1[-.\\s]?)?\\(?\\d{3}\\)?[-.\\s]\\d{3}[-.\\s]\\d{4}|(?:\\+?91[-.\\s]?)?[6-9]\\d{9}\\b|\\+?\\d{1,3}[-.\\s]\\(?\\d{2,5}\\)?[-.\\s]\\d{3,4}[-.\\s]?\\d{3,4}");
    private static final Pattern NAME_INTRO_RX = Pattern.compile("(?:i['’]m|i am|my name is|this is|call me|thanks,|regards,)\\s+([A-Z][a-z]{2,20}(?:\\s+[A-Z][a-z]{2,20})?)");
    private static final Pattern BUDGET_RX = Pattern.compile("(?:₹|Rs\\.?|INR|\\$)\\s?[0-9][0-9,]*(?:\\.[0-9]+)?\\s*(?:[kKmMlL]|lakh|lakhs|cr|crore)?(?:/mo|/month|/yr|/year)?");

    private static final List<String> TORONTO_AREAS = List.of(
            "Downtown Toronto", "North York", "Scarborough", "Etobicoke", "Mississauga",
            "Brampton", "Markham", "Vaughan", "Richmond Hill", "Yorkville", "Liberty Village",
            "Midtown", "Yonge & Eglinton", "Entertainment District", "Waterfront", "East York", "Toronto"
    );

    private record RawCandidate(
            String externalKey,
            String source,
            String sourceUrl,
            String authorName,
            String authorProfileUrl,
            String title,
            String text,
            Instant postedAt
    ) {}

    private record ClassifiedIntent(
            boolean isSeeker,
            String contactName,
            String phone,
            String email,
            String bhkType,
            String intentType,
            String area,
            String budget,
            int urgencyScore,
            String summary,
            String outreachDraft
    ) {}

    private final ScrapedLeadRepository scrapedRepo;
    private final LeadScraperConfigRepository configRepo;
    private final MarketingLeadRepository leadRepo;
    private final MarketingLeadCategoryRepository categoryRepo;
    private final MarketingLeadChannelRepository channelRepo;
    private final TenantMailService tenantMailService;
    private final GroqContentGenerator groq;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;

    public TorontoLeadScraperService(
            ScrapedLeadRepository scrapedRepo,
            LeadScraperConfigRepository configRepo,
            MarketingLeadRepository leadRepo,
            MarketingLeadCategoryRepository categoryRepo,
            MarketingLeadChannelRepository channelRepo,
            TenantMailService tenantMailService,
            GroqContentGenerator groq,
            ObjectMapper objectMapper) {
        this.scrapedRepo = scrapedRepo;
        this.configRepo = configRepo;
        this.leadRepo = leadRepo;
        this.categoryRepo = categoryRepo;
        this.channelRepo = channelRepo;
        this.tenantMailService = tenantMailService;
        this.groq = groq;
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(12))
                .followRedirects(HttpClient.Redirect.NORMAL)
                .build();
    }

    public static boolean isK12Tenant(UUID tenantId) {
        return K12_AR_VR_TENANT_ID.equals(tenantId);
    }

    public LeadScraperConfig getOrCreateConfig(UUID tenantId) {
        return configRepo.findById(tenantId)
                .map(cfg -> {
                    if (isK12Tenant(tenantId) && looksLikeRealEstateConfig(cfg)) {
                        applyK12ConfigDefaults(cfg);
                        return configRepo.save(cfg);
                    }
                    return cfg;
                })
                .orElseGet(() -> {
                    LeadScraperConfig cfg = new LeadScraperConfig(tenantId);
                    if (isK12Tenant(tenantId)) {
                        applyK12ConfigDefaults(cfg);
                    }
                    return configRepo.save(cfg);
                });
    }

    private static boolean looksLikeRealEstateConfig(LeadScraperConfig cfg) {
        String b = safe(cfg.getBhkTypes()).toUpperCase(Locale.ROOT);
        return b.contains("1BHK") || b.contains("2BHK") || b.contains("3BHK") || b.contains("STUDIO");
    }

    private static void applyK12ConfigDefaults(LeadScraperConfig cfg) {
        cfg.setEnabled(true);
        cfg.setCity("Toronto, Canada");
        cfg.setBhkTypes("AR_VR_LAB,STEM_ROBOTICS,VR_CURRICULUM,ATL_NEP_LAB");
        cfg.setIntentType("ALL");
        cfg.setSubreddits("OntarioTeachers,edtech,k12sysadmin,Teachers,CanadianTeachers");
        cfg.setCustomKeywords("K12 AR VR lab, STEM robotics lab, school principal Toronto, Ontario school board EdTech, VR classroom GTA");
        cfg.setAutoSaveToCrm(true);
    }

    @Scheduled(fixedDelay = 3_600_000L, initialDelay = 15_000L)
    public void scheduledAutoScan() {
        Instant cutoff = Instant.now().minusSeconds(6 * 3600L);
        for (LeadScraperConfig cfg : configRepo.findByEnabledTrue()) {
            if (cfg.getLastRunAt() != null && cfg.getLastRunAt().isAfter(cutoff)) {
                continue;
            }
            try {
                scanNow(cfg.getTenantId(), null);
            } catch (Exception e) {
                log.warn("Scheduled Toronto lead scan failed for tenant {}: {}", cfg.getTenantId(), e.getMessage());
            }
        }
    }

    @Transactional
    public Map<String, Object> scanNow(UUID tenantId, Map<String, Object> overrides) {
        if (isK12Tenant(tenantId)) {
            return scanK12ClientsNow(tenantId, overrides);
        }
        LeadScraperConfig cfg = getOrCreateConfig(tenantId);
        String city = overrides != null && hasText(overrides.get("city")) ? overrides.get("city").toString().trim() : cfg.getCity();
        String bhkFilterRaw = overrides != null && hasText(overrides.get("bhkTypes")) ? overrides.get("bhkTypes").toString().trim() : cfg.getBhkTypes();
        String intentFilter = overrides != null && hasText(overrides.get("intentType")) ? overrides.get("intentType").toString().trim().toUpperCase(Locale.ROOT) : cfg.getIntentType();
        String subredditsRaw = overrides != null && hasText(overrides.get("subreddits")) ? overrides.get("subreddits").toString().trim() : cfg.getSubreddits();
        String customKeywords = overrides != null && overrides.get("customKeywords") != null ? overrides.get("customKeywords").toString().trim() : safe(cfg.getCustomKeywords());
        boolean autoSave = overrides != null && overrides.get("autoSaveToCrm") != null
                ? Boolean.parseBoolean(overrides.get("autoSaveToCrm").toString())
                : cfg.isAutoSaveToCrm();
        boolean clearExisting = overrides != null && Boolean.parseBoolean(String.valueOf(overrides.get("clearExisting")));
        if (clearExisting) {
            scrapedRepo.deleteAllByTenantId(tenantId);
            scrapedRepo.flush();
        } else {
            // Auto-purge any stale real-estate/home rows inside K12 workspace
            List<ScrapedLead> staleHomeRows = scrapedRepo.findAllByTenantIdOrderByCreatedAtDesc(tenantId).stream()
                    .filter(s -> isLegacyRealEstateRow(s))
                    .toList();
            if (!staleHomeRows.isEmpty()) {
                scrapedRepo.deleteAll(staleHomeRows);
                scrapedRepo.flush();
            }
        }

        List<String> sourcesUsed = new ArrayList<>();
        Set<String> targetBhkSet = parseSet(bhkFilterRaw);
        List<RawCandidate> redditCandidates = new ArrayList<>();
        // 1. Collect from Reddit public JSON API (Toronto housing communities)
        List<String> subs = Arrays.stream(safe(subredditsRaw).split("[,\\s]+"))
                .map(s -> s.trim().replaceFirst("^/?r/", ""))
                .filter(s -> !s.isBlank())
                .distinct()
                .limit(6)
                .toList();

        int redditFetched = 0;
        for (String sub : subs) {
            List<RawCandidate> hits = fetchRedditIntentPosts(sub, targetBhkSet, intentFilter);
            redditCandidates.addAll(hits);
            redditFetched += hits.size();
        }
        if (redditFetched > 0) sourcesUsed.add("Reddit (" + redditFetched + ")");

        // 2. Collect from Google via SerpAPI if configured for this tenant or platform (BUY + RENT + Forums + FB + X)
        TenantMailService.ResolvedSerpContext serp = tenantMailService.resolveSerpContext(tenantId);
        List<RawCandidate> serpHits = new ArrayList<>();
        int serpFetched = 0;
        if (serp.configured()) {
            serpHits = fetchSerpIntentResults(serp.apiKey(), city, targetBhkSet, intentFilter, customKeywords);
            serpFetched = serpHits.size();
            if (serpFetched > 0) sourcesUsed.add("Google/SerpAPI (" + serpFetched + ")");
        }

        // Interleave SerpAPI (which puts BUY & multi-source first) with direct Reddit so neither crowds out the other
        List<RawCandidate> rawCandidates = interleaveCandidates(List.of(serpHits, redditCandidates));

        // Deduplicate against already saved leads & current batch
        Map<String, RawCandidate> uniqueBatch = new LinkedHashMap<>();
        for (RawCandidate rc : rawCandidates) {
            if (!scrapedRepo.existsByTenantIdAndExternalKey(tenantId, rc.externalKey())) {
                uniqueBatch.putIfAbsent(rc.externalKey(), rc);
            }
        }
        List<RawCandidate> freshCandidates = new ArrayList<>(uniqueBatch.values());

        int savedCount = 0;
        int crmSyncedCount = 0;
        int filteredOut = 0;

        if (!freshCandidates.isEmpty()) {
            List<RawCandidate> batchSlice = freshCandidates.stream().limit(36).toList();
            Map<String, ClassifiedIntent> aiResults = classifyBatchWithGroq(batchSlice, city);

            for (RawCandidate rc : batchSlice) {
                ClassifiedIntent ci = aiResults.getOrDefault(rc.externalKey(), classifyWithRegex(rc));
                if (!ci.isSeeker()) {
                    filteredOut++;
                    continue;
                }
                if (!targetBhkSet.isEmpty() && !"OTHER".equals(ci.bhkType()) && !targetBhkSet.contains(ci.bhkType())) {
                    // keep if user explicitly enabled OTHER or matching BHK
                    if (!targetBhkSet.contains("ALL")) {
                        filteredOut++;
                        continue;
                    }
                }
                if (!"ALL".equals(intentFilter) && !intentFilter.equalsIgnoreCase(ci.intentType())) {
                    filteredOut++;
                    continue;
                }

                String combinedCleanText = stripUrls(rc.title() + " " + rc.text());
                String resolvedPhone = hasText(ci.phone()) ? ci.phone().trim() : extractFirst(PHONE_RX, combinedCleanText);
                String resolvedEmail = hasText(ci.email()) ? ci.email().trim() : extractFirst(EMAIL_RX, combinedCleanText);
                String resolvedName = resolveBestName(ci.contactName(), rc.authorName(), combinedCleanText);
                String areaResolved = hasText(ci.area()) ? ci.area().trim() : city;

                ScrapedLead entity = new ScrapedLead(UUID.randomUUID(), tenantId, rc.externalKey(), rc.source(), rc.title());
                entity.setSourceUrl(rc.sourceUrl());
                entity.setAuthorName(resolvedName);
                entity.setAuthorProfileUrl(rc.authorProfileUrl());
                entity.setContactEmail(resolvedEmail);
                entity.setContactPhone(resolvedPhone);
                entity.setSnippet(ci.summary().isBlank() ? snippet(rc.text(), 450) : ci.summary());
                entity.setCity(areaResolved);
                entity.setBhkType(ci.bhkType());
                entity.setIntentType(ci.intentType());
                entity.setBudget(ci.budget());
                entity.setUrgencyScore(ci.urgencyScore());
                entity.setStatus(ci.urgencyScore() >= 75 ? "HOT" : (ci.urgencyScore() >= 50 ? "WARM" : "COLD"));
                entity.setOutreachDraft(hasText(ci.outreachDraft())
                        ? ci.outreachDraft().trim()
                        : buildFallbackOutreachDraft(resolvedName, ci.bhkType(), ci.intentType(), areaResolved, ci.budget()));
                entity.setPostedAt(rc.postedAt());

                ScrapedLead persisted = scrapedRepo.save(entity);
                savedCount++;

                if (autoSave) {
                    pushToCrm(persisted);
                    crmSyncedCount++;
                }
            }
        }

        String summary = String.format(
                "Scanned %d candidates (%s) · Added %d new Toronto seekers (%d synced to Lead Management, %d realtor/non-seeker filtered).",
                rawCandidates.size(),
                sourcesUsed.isEmpty() ? "0 hits" : String.join(", ", sourcesUsed),
                savedCount, crmSyncedCount, filteredOut
        );

        cfg.setLastRunAt(Instant.now());
        cfg.setLastRunSummary(summary.length() <= 490 ? summary : summary.substring(0, 490));
        cfg.setUpdatedAt(Instant.now());
        configRepo.save(cfg);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("scannedCount", rawCandidates.size());
        out.put("addedCount", savedCount);
        out.put("crmSyncedCount", crmSyncedCount);
        out.put("filteredOutCount", filteredOut);
        out.put("sources", sourcesUsed);
        out.put("summary", summary);
        return out;
    }

    @Transactional
    public MarketingLead pushToCrm(ScrapedLead sl) {
        if (sl.isSavedToCrm() && sl.getCrmLeadId() != null) {
            return leadRepo.findByIdAndTenantId(sl.getCrmLeadId(), sl.getTenantId()).orElse(null);
        }

        UUID tenant = sl.getTenantId();
        boolean k12 = isK12Tenant(tenant);
        String catName = k12
                ? switch (sl.getBhkType()) {
                    case "AR_VR_LAB" -> "K12 - AR/VR Classroom Lab";
                    case "STEM_ROBOTICS" -> "K12 - STEM & Robotics Lab";
                    case "VR_CURRICULUM" -> "K12 - VR Curriculum & DIY Kits";
                    case "ATL_NEP_LAB" -> "K12 - Atal Tinkering & NEP Lab";
                    default -> "K12 - AR/VR School Prospects";
                }
                : switch (sl.getBhkType()) {
                    case "1BHK" -> "Toronto - 1BHK / 1BR";
                    case "2BHK" -> "Toronto - 2BHK / 2BR";
                    case "3BHK" -> "Toronto - 3BHK / 3BR";
                    case "STUDIO" -> "Toronto - Studio";
                    default -> "Toronto Real Estate Seekers";
                };
        MarketingLeadCategory category = findOrCreateCategory(tenant, catName);
        MarketingLeadChannel channel = findOrCreateChannel(tenant, k12 ? "O2i K12 AR/VR Client Scraper" : "Toronto Lead Scraper");

        String displayName = hasText(sl.getAuthorName()) ? sl.getAuthorName() : (k12 ? "K-12 School / Principal" : "Toronto Home Seeker");
        MarketingLead lead = new MarketingLead(UUID.randomUUID(), tenant, displayName);
        lead.setCompany(hasText(sl.getCity()) ? sl.getCity() : (k12 ? "K-12 Institution" : "Toronto, Canada"));
        lead.setDesignation(k12 ? (sl.getIntentType() + " Lead") : (sl.getIntentType() + " Seeker"));
        if (hasText(sl.getContactEmail())) lead.setEmail(sl.getContactEmail());
        if (hasText(sl.getContactPhone())) lead.setPhone(sl.getContactPhone());
        if (hasText(sl.getSourceUrl())) lead.setLinkedinUrl(sl.getSourceUrl());
        lead.setCategory(category.getId(), category.getName());
        lead.setInterest(sl.getBhkType() + " · " + sl.getIntentType() + (hasText(sl.getCity()) ? " (" + sl.getCity() + ")" : ""));
        lead.setReferenceChannel(channel.getId(), sl.getSource());
        lead.setStatus(sl.getStatus());
        lead.setPipeline("INITIAL_CONTACT");
        lead.setScore(sl.getUrgencyScore());
        if (hasText(sl.getBudget())) lead.setDealValue(sl.getBudget());

        StringBuilder note = new StringBuilder();
        note.append("[").append(sl.getSource()).append("] ").append(sl.getTitle());
        if (hasText(sl.getSnippet())) note.append("\n\n").append(sl.getSnippet());
        if (hasText(sl.getOutreachDraft())) note.append("\n\nAI Outreach Draft:\n").append(sl.getOutreachDraft());
        if (hasText(sl.getSourceUrl())) note.append("\n\nPost URL: ").append(sl.getSourceUrl());
        lead.setNotes(note.toString());

        MarketingLead savedLead = leadRepo.save(lead);
        sl.setSavedToCrm(true);
        sl.setCrmLeadId(savedLead.getId());
        scrapedRepo.save(sl);
        return savedLead;
    }

    private MarketingLeadCategory findOrCreateCategory(UUID tenant, String name) {
        return categoryRepo.findAllByTenantIdOrderByCreatedAtAsc(tenant).stream()
                .filter(c -> name.equalsIgnoreCase(c.getName()))
                .findFirst()
                .orElseGet(() -> categoryRepo.save(new MarketingLeadCategory(
                        UUID.randomUUID(), tenant, name, "#2563EB", "Auto-grouped Toronto scraped prospects")));
    }

    private MarketingLeadChannel findOrCreateChannel(UUID tenant, String name) {
        return channelRepo.findAllByTenantIdOrderByCreatedAtAsc(tenant).stream()
                .filter(c -> name.equalsIgnoreCase(c.getName()))
                .findFirst()
                .orElseGet(() -> channelRepo.save(new MarketingLeadChannel(
                        UUID.randomUUID(), tenant, name, "#7C3AED", "Automated Toronto Real Estate Lead Scraper")));
    }

    private List<RawCandidate> fetchRedditIntentPosts(String subreddit, Set<String> bhkSet, String intentFilter) {
        List<RawCandidate> out = new ArrayList<>();
        try {
            String query = buildRedditSearchQuery(bhkSet, intentFilter);
            String url = "https://www.reddit.com/r/" + enc(subreddit)
                    + "/search.json?q=" + enc(query)
                    + "&restrict_sr=1&sort=new&t=month&limit=25";

            HttpRequest req = HttpRequest.newBuilder(URI.create(url))
                    .timeout(Duration.ofSeconds(15))
                    .header("User-Agent", "Mozilla/5.0 (compatible; O2iRealEstateFinder/1.0)")
                    .header("Accept", "application/json")
                    .GET()
                    .build();

            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
                log.debug("Reddit search returned HTTP {} for r/{}", resp.statusCode(), subreddit);
                return out;
            }

            JsonNode children = objectMapper.readTree(resp.body()).path("data").path("children");
            if (!children.isArray()) return out;

            for (JsonNode child : children) {
                JsonNode d = child.path("data");
                String id = d.path("id").asText("");
                String title = d.path("title").asText("").trim();
                String body = d.path("selftext").asText("").trim();
                String author = d.path("author").asText("").trim();
                String permalink = d.path("permalink").asText("");
                long createdUtc = d.path("created_utc").asLong(0L);

                if (id.isBlank() || title.isBlank() || "[deleted]".equalsIgnoreCase(author) || "AutoModerator".equalsIgnoreCase(author)) {
                    continue;
                }
                if (looksLikeListingOrAgentAd(title + " " + body)) {
                    continue;
                }

                String postUrl = permalink.startsWith("http") ? permalink : ("https://www.reddit.com" + permalink);
                String profileUrl = !author.isBlank() ? ("https://www.reddit.com/user/" + author) : "";
                Instant postedAt = createdUtc > 0 ? Instant.ofEpochSecond(createdUtc) : Instant.now();

                out.add(new RawCandidate(
                        "reddit:" + id,
                        "Reddit r/" + subreddit,
                        postUrl,
                        "u/" + author,
                        profileUrl,
                        title,
                        body,
                        postedAt
                ));
            }
        } catch (Exception e) {
            log.warn("Reddit scrape error on r/{}: {}", subreddit, e.getMessage());
        }
        return out;
    }

    private List<RawCandidate> fetchSerpIntentResults(
            String apiKey,
            String city,
            Set<String> bhkSet,
            String intentFilter,
            String customKeywords) {
        String cityNeedle = hasText(city) ? city.replace(", Canada", "").trim() : "Toronto";
        List<String> queries = new ArrayList<>();
        if (!"RENT".equals(intentFilter)) {
            // BUY Bucket 1: Reddit Canadian home-buyer communities (short syntax so Google enforces site:)
            queries.add("(\"first time home buyer\" OR \"buying a condo\" OR \"buying a house\" OR \"looking to buy\") (Toronto OR Mississauga OR Brampton OR Markham OR \"North York\") (site:reddit.com/r/TorontoRealEstate OR site:reddit.com/r/PersonalFinanceCanada OR site:reddit.com/r/RealEstateCanada OR site:reddit.com/r/FirstTimeHomeBuyer)");
            // BUY Bucket 2: UrbanToronto Forum + Ontario/GTA buyer subreddits (no PoW anti-bot gate)
            queries.add("(\"looking to buy\" OR \"buying a condo\" OR \"buying a house\" OR \"first time buyer\" OR \"realtor recommendation\") (Toronto OR Mississauga OR Markham OR Vaughan) (condo OR house OR mortgage) (site:urbantoronto.ca/forum OR site:reddit.com/r/OntarioRealEstate OR site:reddit.com/r/MortgagesCanada OR site:reddit.com/r/askTO OR site:reddit.com/r/mississauga)");
            // BUY Bucket 3: Facebook Groups BUY seeker posts
            queries.add("(\"looking to buy\" OR \"looking for a house\" OR \"looking for detached\" OR \"looking for a condo\") (Toronto OR Mississauga OR Brampton OR Markham OR Scarborough) site:facebook.com/groups/*/posts");
            // BUY Bucket 4: X (Twitter) & LinkedIn home-buying seekers
            queries.add("(\"looking to buy\" OR \"house hunting\" OR \"buying a house\" OR \"need a realtor\") (Toronto OR Mississauga OR Brampton) (house OR condo OR home) (site:x.com OR site:linkedin.com/posts)");
        }
        if (!"BUY".equals(intentFilter)) {
            // RENT Bucket 1: Reddit + Kijiji rentals
            queries.add("(\"looking for\" OR \"looking to rent\") (\"1 bedroom\" OR \"2 bedroom\" OR \"3 bedroom\" OR \"1BR\" OR \"2BR\") " + cityNeedle
                    + " (site:reddit.com/r/TorontoRenting OR site:reddit.com/r/TorontoHousing OR site:kijiji.ca/v-)");
            // RENT Bucket 2: Facebook Groups rental seekers
            queries.add("(\"looking to rent\" OR \"looking for\") (\"1 bedroom\" OR \"2 bedroom\" OR \"3 bedroom\" OR \"1BR\" OR \"2BR\") " + cityNeedle
                    + " site:facebook.com/groups/*/posts");
        }

        List<List<RawCandidate>> buckets = new ArrayList<>();
        for (String q : queries) {
            List<RawCandidate> bucketHits = new ArrayList<>();
            try {
                String url = "https://serpapi.com/search.json?engine=google&gl=ca&hl=en&tbs=qdr:m&num=12&q="
                        + enc(q) + "&api_key=" + enc(apiKey);

                HttpRequest req = HttpRequest.newBuilder(URI.create(url))
                        .timeout(Duration.ofSeconds(18))
                        .header("Accept", "application/json")
                        .GET()
                        .build();

                HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
                if (resp.statusCode() != 200) continue;

                JsonNode organic = objectMapper.readTree(resp.body()).path("organic_results");
                if (!organic.isArray()) continue;

                for (JsonNode item : organic) {
                    String link = item.path("link").asText("").trim();
                    String title = item.path("title").asText("").trim();
                    String snippet = item.path("snippet").asText("").trim();
                    if (link.isBlank() || title.isBlank() || isJunkDirectoryUrl(link) || looksLikeListingOrAgentAd(title + " " + snippet)) {
                        continue;
                    }
                    RawCandidate candidate = enrichSerpCandidate(link, title, snippet);
                    bucketHits.add(candidate);
                }
            } catch (Exception e) {
                log.warn("SerpAPI real-estate scan skipped: {}", e.getMessage());
            }
            if (!bucketHits.isEmpty()) {
                buckets.add(bucketHits);
            }
        }
        return interleaveCandidates(buckets);
    }

    private static List<RawCandidate> interleaveCandidates(List<List<RawCandidate>> buckets) {
        List<RawCandidate> out = new ArrayList<>();
        int max = 0;
        for (List<RawCandidate> b : buckets) {
            if (b != null && b.size() > max) max = b.size();
        }
        for (int i = 0; i < max; i++) {
            for (List<RawCandidate> b : buckets) {
                if (b != null && i < b.size()) {
                    out.add(b.get(i));
                }
            }
        }
        return out;
    }

    private RawCandidate enrichSerpCandidate(String link, String title, String snippet) {
        String platform = detectPlatformLabel(link);
        String author = extractWebAuthorName(link, title);
        String profileUrl = extractSocialProfileUrl(link);
        String fullTitle = title;
        String fullText = snippet;
        String key = "web:" + Integer.toHexString(link.hashCode());

        // For Reddit links from SerpAPI, pull the actual post JSON to get exact u/username & full selftext!
        if (link.toLowerCase(Locale.ROOT).contains("reddit.com/r/") && link.toLowerCase(Locale.ROOT).contains("/comments/")) {
            try {
                String cleanLink = link.split("\\?")[0].replaceAll("/+$", "");
                HttpRequest req = HttpRequest.newBuilder(URI.create(cleanLink + ".json?limit=1"))
                        .timeout(Duration.ofSeconds(8))
                        .header("User-Agent", "Mozilla/5.0 (compatible; O2iRealEstateFinder/1.0)")
                        .header("Accept", "application/json")
                        .GET()
                        .build();
                HttpResponse<String> r = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
                if (r.statusCode() == 200) {
                    JsonNode root = objectMapper.readTree(r.body());
                    JsonNode postData = root.isArray() && !root.isEmpty()
                            ? root.path(0).path("data").path("children").path(0).path("data")
                            : null;
                    if (postData != null && !postData.isMissingNode()) {
                        String postId = postData.path("id").asText("");
                        String rAuthor = postData.path("author").asText("").trim();
                        String rSub = postData.path("subreddit").asText("").trim();
                        String rTitle = postData.path("title").asText("").trim();
                        String rBody = postData.path("selftext").asText("").trim();
                        if (!postId.isBlank()) key = "reddit:" + postId;
                        if (!rSub.isBlank()) platform = "Reddit r/" + rSub;
                        if (!rAuthor.isBlank() && !"[deleted]".equalsIgnoreCase(rAuthor)) {
                            author = "u/" + rAuthor;
                            profileUrl = "https://www.reddit.com/user/" + rAuthor;
                        }
                        if (!rTitle.isBlank()) fullTitle = rTitle;
                        if (!rBody.isBlank()) fullText = rBody;
                    }
                }
            } catch (Exception ignored) {}
        }

        return new RawCandidate(key, platform, link, author, profileUrl, fullTitle, fullText, Instant.now());
    }

    private static boolean isJunkDirectoryUrl(String link) {
        String l = safe(link).toLowerCase(Locale.ROOT);
        if (l.contains("zillow.com") || l.contains("rentals.ca") || l.contains("realtor.ca") || l.contains("realtor.com")
                || l.contains("rentfaster.ca") || l.contains("condos.ca") || l.contains("housesigma.com") || l.contains("strata.ca")
                || l.contains("zolo.ca") || l.contains("wowa.ca") || l.contains("youtube.com") || l.contains("instagram.com")
                || l.contains("tiktok.com") || l.contains("ownersdirectmalta") || l.contains("redflagdeals.com")
                || l.contains("official-mortgage-rates-thread")) {
            return true;
        }
        boolean allowedCommunity = (l.contains("reddit.com/r/") && l.contains("/comments/"))
                || (l.contains("facebook.com/groups/") && (l.contains("/posts/") || l.contains("/permalink/")))
                || l.contains("urbantoronto.ca/forum/threads/")
                || l.contains("kijiji.ca/v-")
                || ((l.contains("x.com/") || l.contains("twitter.com/")) && l.contains("/status/"))
                || l.contains("linkedin.com/posts/")
                || l.contains("quora.com/");
        return !allowedCommunity;
    }

    @Transactional
    public ScrapedLead updateOrRegenerateDraft(UUID tenantId, UUID scrapedId, String customDraft, boolean regenerate) {
        ScrapedLead sl = scrapedRepo.findByIdAndTenantId(scrapedId, tenantId)
                .orElseThrow(() -> new IllegalArgumentException("Scraped lead not found"));

        if (!regenerate && hasText(customDraft)) {
            sl.setOutreachDraft(customDraft.trim());
            return scrapedRepo.save(sl);
        }

        try {
            boolean k12 = isK12Tenant(tenantId);
            String sys = k12
                    ? "You are a Senior EdTech Partnerships Advisor at O2i (Oxygen to Innovation — https://o2i.tech/). "
                      + "Write a warm, personalized 2-3 sentence outreach message pitching O2i's K-12 AR/VR Classroom Labs, AI & Robotics, DIY IoT/3D Printing Kits, and NEP 2020 / Atal Tinkering Lab solutions. "
                      + "Invite them to a live 15-min AR/VR lab demo or sample curriculum walkthrough. Return ONLY JSON: {\"draft\": \"...\"}."
                    : "You are a helpful RE/MAX Toronto real estate advisor writing a short, warm, non-spammy outreach DM/comment reply. "
                      + "Mention their exact BHK/bedroom preference, Toronto neighborhood, and invite them for a quick chat or curated listings link. "
                      + "Return ONLY JSON: {\"draft\": \"2-3 concise sentences max\"}.";
            String usr = "Prospect Name/Handle: " + safe(sl.getAuthorName()) + "\n"
                    + "Platform: " + safe(sl.getSource()) + "\n"
                    + (k12 ? "Solution Track: " : "Unit Wanted: ") + safe(sl.getBhkType()) + " (" + safe(sl.getIntentType()) + ")\n"
                    + "Area: " + safe(sl.getCity()) + "\n"
                    + "Budget: " + safe(sl.getBudget()) + "\n"
                    + "Post Title: " + safe(sl.getTitle()) + "\n"
                    + "Need Summary: " + safe(sl.getSnippet());
            JsonNode json = groq.generateStructuredJson(sys, usr);
            String draft = json.path("draft").asText("").trim();
            if (!draft.isBlank()) {
                sl.setOutreachDraft(draft);
                return scrapedRepo.save(sl);
            }
        } catch (Exception e) {
            log.debug("AI draft fallback for scraped lead {}: {}", scrapedId, e.getMessage());
        }
        sl.setOutreachDraft(isK12Tenant(tenantId)
                ? buildK12FallbackOutreachDraft(sl.getAuthorName(), sl.getBhkType(), sl.getIntentType(), sl.getCity(), sl.getTitle())
                : buildFallbackOutreachDraft(sl.getAuthorName(), sl.getBhkType(), sl.getIntentType(), sl.getCity(), sl.getBudget()));
        return scrapedRepo.save(sl);
    }

    private Map<String, ClassifiedIntent> classifyBatchWithGroq(List<RawCandidate> batch, String city) {
        Map<String, ClassifiedIntent> out = new LinkedHashMap<>();
        String sys = "You are a Toronto (Canada) RE/MAX real estate lead qualifier. "
                + "For each post, decide whether the author is genuinely SEEKING/ASKING about BUYING or RENTING a residential unit (1BHK/1BR, 2BHK/2BR, 3BHK/3BR, Studio, Condo, Townhouse, House) in " + city + " or Greater Toronto Area. "
                + "Include first-time home buyers (FTHB), pre-approval seekers, and buyers comparing neighborhoods or asking for a realtor. "
                + "Mark isSeeker=false if it is a realtor/broker/landlord advertising listings or services, news video/article, or non-housing discussion (like video games, gift cards, or commercial news). "
                + "Extract any real person name, phone number, or email explicitly present in the post/title (never invent fake phone numbers or emails; leave empty if none). "
                + "Also write a friendly, personalized 2-sentence RE/MAX Toronto DM reply (`outreachDraft`) referencing their BUY/RENT goal, unit type, budget, and area. "
                + "Return ONLY JSON: {\"items\": [{\"key\": \"...\", \"isSeeker\": true/false, \"contactName\": \"real name if mentioned or empty\", \"phone\": \"phone if present or empty\", \"email\": \"email if present or empty\", \"bhkType\": \"1BHK\"|\"2BHK\"|\"3BHK\"|\"STUDIO\"|\"OTHER\", \"intentType\": \"RENT\"|\"BUY\"|\"INVEST\", \"area\": \"Toronto neighborhood\", \"budget\": \"$... or empty\", \"urgencyScore\": 0-100, \"summary\": \"concise 1-sentence buyer/renter need\", \"outreachDraft\": \"short warm RE/MAX outreach message\"}]}.";

        for (int start = 0; start < batch.size(); start += 15) {
            List<RawCandidate> chunk = batch.subList(start, Math.min(start + 15, batch.size()));
            try {
                StringBuilder itemsTxt = new StringBuilder();
                for (int i = 0; i < chunk.size(); i++) {
                    RawCandidate rc = chunk.get(i);
                    itemsTxt.append("[").append(i).append("] KEY=").append(rc.externalKey())
                            .append(" | SOURCE=").append(rc.source())
                            .append(" | AUTHOR=").append(rc.authorName())
                            .append(" | TITLE=").append(rc.title())
                            .append(" | TEXT=").append(snippet(rc.text(), 360))
                            .append("\n");
                }

                JsonNode res = groq.generateStructuredJson(sys, itemsTxt.toString());
                JsonNode items = res.path("items");
                if (items.isArray()) {
                    for (JsonNode it : items) {
                        String key = it.path("key").asText("");
                        if (key.isBlank()) continue;
                        out.put(key, new ClassifiedIntent(
                                it.path("isSeeker").asBoolean(true),
                                it.path("contactName").asText("").trim(),
                                it.path("phone").asText("").trim(),
                                it.path("email").asText("").trim(),
                                normalizeBhk(it.path("bhkType").asText("OTHER")),
                                normalizeIntent(it.path("intentType").asText("RENT")),
                                it.path("area").asText(city),
                                it.path("budget").asText(""),
                                Math.max(10, Math.min(100, it.path("urgencyScore").asInt(65))),
                                it.path("summary").asText(""),
                                it.path("outreachDraft").asText("").trim()
                        ));
                    }
                }
            } catch (Exception e) {
                log.debug("Groq classification chunk fallback to regex parser: {}", e.getMessage());
            }
        }
        return out;
    }

    private ClassifiedIntent classifyWithRegex(RawCandidate rc) {
        String cleanText = stripUrls(rc.title() + " " + rc.text());
        String lower = cleanText.toLowerCase(Locale.ROOT);
        boolean seekerSignals = lower.contains("looking for") || lower.contains("searching")
                || lower.contains("need a ") || lower.contains("want to buy") || lower.contains("looking to buy")
                || lower.contains("buying a ") || lower.contains("first time") || lower.contains("fthb")
                || lower.contains("house hunting") || lower.contains("pre-approval") || lower.contains("preapproval")
                || lower.contains("down payment") || lower.contains("realtor recommendation") || lower.contains("choose the right realtor")
                || lower.contains("iso ") || lower.contains("moving to toronto") || lower.contains("anyone renting")
                || lower.contains("apartment hunt") || lower.contains("condo search") || lower.contains("buy a condo")
                || lower.contains("buy a home") || lower.contains("buy a house");
        boolean isSeeker = seekerSignals && !looksLikeListingOrAgentAd(lower);

        String bhk = "OTHER";
        if (lower.matches(".*\\b(3\\s*bhk|3\\s*br|3\\s*bed|three\\s*bed|detached|townhouse|townhome|freehold).*")) bhk = "3BHK";
        else if (lower.matches(".*\\b(2\\s*bhk|2\\s*br|2\\s*bed|two\\s*bed|2\\+1).*")) bhk = "2BHK";
        else if (lower.matches(".*\\b(1\\s*bhk|1\\s*br|1\\s*bed|one\\s*bed|1\\+1).*")) bhk = "1BHK";
        else if (lower.contains("studio") || lower.contains("bachelor")) bhk = "STUDIO";

        boolean hasBuy = lower.contains("buy") || lower.contains("purchase") || lower.contains("first time")
                || lower.contains("fthb") || lower.contains("mortgage") || lower.contains("down payment")
                || lower.contains("pre-approval") || lower.contains("preapproval") || lower.contains("freehold")
                || lower.contains("house hunting") || lower.contains("cash back");
        boolean hasRentOnly = (lower.contains("rent") || lower.contains("tenant") || lower.contains("lease") || lower.contains("roommate"))
                && !lower.contains("instead of renting") && !lower.contains("rent again or buy");
        String intent = (hasBuy && !hasRentOnly) || lower.contains("instead of renting") ? "BUY" : "RENT";

        String area = "Toronto";
        for (String a : TORONTO_AREAS) {
            if (lower.contains(a.toLowerCase(Locale.ROOT))) {
                area = a;
                break;
            }
        }
        String budget = extractFirst(BUDGET_RX, cleanText);
        String phone = extractFirst(PHONE_RX, cleanText);
        String email = extractFirst(EMAIL_RX, cleanText);
        String foundName = resolveBestName("", rc.authorName(), cleanText);
        int score = isSeeker ? (!budget.isBlank() || !phone.isBlank() ? 80 : 65) : 25;
        String draft = buildFallbackOutreachDraft(foundName, bhk, intent, area, budget);
        return new ClassifiedIntent(isSeeker, foundName, phone, email, bhk, intent, area, budget, score, snippet(rc.text(), 220), draft);
    }

    private static String resolveBestName(String groqName, String authorHandle, String cleanText) {
        if (hasText(groqName) && !"unknown".equalsIgnoreCase(groqName.trim())) {
            String g = groqName.trim();
            if (hasText(authorHandle) && authorHandle.startsWith("u/") && !g.equalsIgnoreCase(authorHandle)) {
                return g + " (" + authorHandle + ")";
            }
            return g;
        }
        Matcher m = NAME_INTRO_RX.matcher(cleanText);
        if (m.find()) {
            String introName = m.group(1).trim();
            if (hasText(authorHandle) && authorHandle.startsWith("u/")) {
                return introName + " (" + authorHandle + ")";
            }
            return introName;
        }
        return hasText(authorHandle) ? authorHandle : "Toronto Home Seeker";
    }

    private static String buildFallbackOutreachDraft(String name, String bhk, String intent, String area, String budget) {
        String greetName = (hasText(name) && !name.startsWith("u/") && !name.contains(".com"))
                ? name.split("\\(")[0].trim()
                : "there";
        String unitLabel = "STUDIO".equals(bhk) ? "studio condo" : ("OTHER".equals(bhk) ? "condo/apartment" : (bhk + " suite"));
        String actionWord = "BUY".equals(intent) ? "buy" : "rent";
        String loc = hasText(area) ? area : "Toronto";
        String bText = hasText(budget) ? (" around " + budget) : "";
        return "Hi " + greetName + ", saw your post looking to " + actionWord + " a " + unitLabel + " in " + loc + bText
                + ". I work with RE/MAX in Toronto and have a few matching off-market and MLS options available right now — happy to send floor plans and details if you're still looking!";
    }

    private static String detectPlatformLabel(String url) {
        String l = safe(url).toLowerCase(Locale.ROOT);
        if (l.contains("facebook.com") || l.contains("fb.com")) return "Facebook";
        if (l.contains("reddit.com")) return "Reddit";
        if (l.contains("redflagdeals.com")) return "RedFlagDeals";
        if (l.contains("urbantoronto.ca")) return "UrbanToronto";
        if (l.contains("x.com") || l.contains("twitter.com")) return "X / Twitter";
        if (l.contains("quora.com")) return "Quora";
        if (l.contains("linkedin.com")) return "LinkedIn";
        if (l.contains("kijiji.ca")) return "Kijiji Canada";
        return "Web / Toronto";
    }

    private static String extractWebAuthorName(String link, String title) {
        String lower = safe(link).toLowerCase(Locale.ROOT);
        if (lower.contains("reddit.com/user/")) {
            Matcher m = Pattern.compile("reddit\\.com/user/([^/?#]+)", Pattern.CASE_INSENSITIVE).matcher(link);
            if (m.find()) return "u/" + m.group(1);
        }
        if (lower.contains("x.com/") || lower.contains("twitter.com/")) {
            Matcher m = Pattern.compile("(?:x|twitter)\\.com/([A-Za-z0-9_]+)/status/", Pattern.CASE_INSENSITIVE).matcher(link);
            if (m.find()) return "@" + m.group(1);
        }
        if (lower.contains("facebook.com")) {
            if (title != null && title.contains("| Facebook")) {
                String left = title.substring(0, title.indexOf("| Facebook")).trim();
                int dash = left.lastIndexOf(" - ");
                if (dash > 0 && left.length() - dash < 42) {
                    return left.substring(dash + 3).trim();
                }
            }
            return "Facebook Post Author";
        }
        if (lower.contains("linkedin.com") && title != null && title.contains(" - ")) {
            String first = title.substring(0, title.indexOf(" - ")).trim();
            if (first.length() > 2 && first.length() < 45) return first;
        }
        return "Toronto Home Seeker";
    }

    private static String extractSocialProfileUrl(String link) {
        if (link == null) return "";
        return link;
    }

    private static String stripUrls(String text) {
        return text == null ? "" : text.replaceAll("https?://\\S+", " ");
    }

    private static boolean looksLikeListingOrAgentAd(String txt) {
        String l = txt.toLowerCase(Locale.ROOT);
        return l.contains("mls#") || l.contains("book a private showing")
                || l.contains("dm to schedule a viewing") || l.contains("listing agent")
                || l.contains("lease assignment available") || l.contains("[for rent]")
                || l.contains("available immediately for rent") || l.contains("sales representative")
                || l.contains("realtor®") || l.contains("check out this") || l.contains("6 costly mistakes")
                || l.contains("gta 6") || l.contains("grand theft auto") || l.contains("google pixel")
                || l.contains("gift card") || l.contains("friday buy/sell/ad")
                || l.contains("rental income potential") || l.contains("room available in")
                || l.contains("selling in brampton") || l.contains("maisonette") || l.contains("malta")
                || l.contains("contact lenses") || l.contains("traffic ticket") || l.contains("f1 (2020");
    }

    private static String buildRedditSearchQuery(Set<String> bhkSet, String intentFilter) {
        List<String> terms = new ArrayList<>();
        if (bhkSet.contains("1BHK") || bhkSet.isEmpty()) terms.add("\"1 bedroom\" OR \"1BR\" OR \"1+1\" OR \"1BHK\"");
        if (bhkSet.contains("2BHK") || bhkSet.isEmpty()) terms.add("\"2 bedroom\" OR \"2BR\" OR \"2+1\" OR \"2BHK\"");
        if (bhkSet.contains("3BHK") || bhkSet.isEmpty()) terms.add("\"3 bedroom\" OR \"3BR\" OR \"3BHK\"");
        String bhkQ = terms.isEmpty() ? "\"bedroom\" OR \"condo\"" : String.join(" OR ", terms);
        String seekerQ = "(\"looking for\" OR \"looking to\" OR \"searching\" OR \"budget\" OR \"moving to\")";
        if ("BUY".equals(intentFilter)) {
            return seekerQ + " (buy OR buying OR condo OR house) (" + bhkQ + ")";
        }
        return seekerQ + " (" + bhkQ + ")";
    }

    private static String extractWebAuthorOrHost(String url) {
        try {
            String host = URI.create(url).getHost();
            return host != null ? host.replaceFirst("^www\\.", "") : "Toronto Prospect";
        } catch (Exception e) {
            return "Toronto Prospect";
        }
    }

    private static Set<String> parseSet(String raw) {
        if (raw == null || raw.isBlank()) return Set.of();
        return Arrays.stream(raw.split("[,\\s]+"))
                .map(s -> s.trim().toUpperCase(Locale.ROOT))
                .filter(s -> !s.isBlank())
                .collect(Collectors.toSet());
    }

    private static String normalizeBhk(String s) {
        String u = s != null ? s.trim().toUpperCase(Locale.ROOT) : "OTHER";
        if (u.contains("1")) return "1BHK";
        if (u.contains("2")) return "2BHK";
        if (u.contains("3")) return "3BHK";
        if (u.contains("STUDIO")) return "STUDIO";
        return "OTHER";
    }

    private static String normalizeIntent(String s) {
        String u = s != null ? s.trim().toUpperCase(Locale.ROOT) : "RENT";
        if (u.contains("BUY") || u.contains("PURCHASE")) return "BUY";
        if (u.contains("INVEST")) return "INVEST";
        return "RENT";
    }

    private static String extractFirst(Pattern rx, String text) {
        if (text == null || text.isBlank()) return "";
        Matcher m = rx.matcher(text);
        return m.find() ? m.group().trim() : "";
    }

    private static String snippet(String s, int max) {
        if (s == null) return "";
        String cleaned = s.replaceAll("\\s+", " ").trim();
        return cleaned.length() <= max ? cleaned : cleaned.substring(0, max) + "...";
    }

    private static boolean hasText(Object o) { return o != null && !o.toString().isBlank(); }
    private static String safe(String s) { return s == null ? "" : s; }
    private static String enc(String s) { return URLEncoder.encode(s != null ? s : "", StandardCharsets.UTF_8); }

    // ─────────────────────────────────────────────────────────────────────────
    // O2i - K12 AR VR Dedicated Client Scraper (Grounded on https://o2i.tech/)
    // ─────────────────────────────────────────────────────────────────────────

    private Map<String, Object> scanK12ClientsNow(UUID tenantId, Map<String, Object> overrides) {
        LeadScraperConfig cfg = getOrCreateConfig(tenantId);
        String region = overrides != null && hasText(overrides.get("city")) ? overrides.get("city").toString().trim() : cfg.getCity();
        String trackRaw = overrides != null && hasText(overrides.get("bhkTypes")) ? overrides.get("bhkTypes").toString().trim() : cfg.getBhkTypes();
        String intentFilter = overrides != null && hasText(overrides.get("intentType")) ? overrides.get("intentType").toString().trim().toUpperCase(Locale.ROOT) : cfg.getIntentType();
        String subredditsRaw = overrides != null && hasText(overrides.get("subreddits")) ? overrides.get("subreddits").toString().trim() : cfg.getSubreddits();
        String customKeywords = overrides != null && overrides.get("customKeywords") != null ? overrides.get("customKeywords").toString().trim() : safe(cfg.getCustomKeywords());
        boolean autoSave = overrides != null && overrides.get("autoSaveToCrm") != null
                ? Boolean.parseBoolean(overrides.get("autoSaveToCrm").toString())
                : cfg.isAutoSaveToCrm();
        boolean clearExisting = overrides != null && Boolean.parseBoolean(String.valueOf(overrides.get("clearExisting")));
        if (clearExisting) {
            scrapedRepo.deleteAllByTenantId(tenantId);
            scrapedRepo.flush();
        } else {
            // Auto-purge any stale real-estate/home rows inside K12 workspace
            List<ScrapedLead> staleHomeRows = scrapedRepo.findAllByTenantIdOrderByCreatedAtDesc(tenantId).stream()
                    .filter(s -> isLegacyRealEstateRow(s))
                    .toList();
            if (!staleHomeRows.isEmpty()) {
                scrapedRepo.deleteAll(staleHomeRows);
                scrapedRepo.flush();
            }
        }

        String o2iProfile = fetchO2iSiteProfile();
        List<String> sourcesUsed = new ArrayList<>();
        Set<String> trackSet = parseSet(trackRaw);

        // 1. Collect from SerpAPI Google (Schools, Principals, ATL/STEM Tenders, LinkedIn Decision Makers)
        TenantMailService.ResolvedSerpContext serp = tenantMailService.resolveSerpContext(tenantId);
        List<RawCandidate> serpHits = new ArrayList<>();
        if (serp.configured()) {
            serpHits = fetchK12SerpClients(serp.apiKey(), region, customKeywords, intentFilter);
            if (!serpHits.isEmpty()) sourcesUsed.add("Google/SerpAPI (" + serpHits.size() + ")");
        }

        // 2. Collect from EdTech / School Reddit communities
        List<RawCandidate> redditHits = new ArrayList<>();
        List<String> subs = Arrays.stream(safe(subredditsRaw).split("[,\\s]+"))
                .map(s -> s.trim().replaceFirst("^/?r/", ""))
                .filter(s -> !s.isBlank())
                .distinct()
                .limit(5)
                .toList();
        for (String sub : subs) {
            redditHits.addAll(fetchK12RedditPosts(sub));
        }
        if (!redditHits.isEmpty()) sourcesUsed.add("Reddit (" + redditHits.size() + ")");

        List<RawCandidate> rawCandidates = interleaveCandidates(List.of(serpHits, redditHits));

        Map<String, RawCandidate> uniqueBatch = new LinkedHashMap<>();
        for (RawCandidate rc : rawCandidates) {
            if (!scrapedRepo.existsByTenantIdAndExternalKey(tenantId, rc.externalKey())) {
                uniqueBatch.putIfAbsent(rc.externalKey(), rc);
            }
        }
        List<RawCandidate> freshCandidates = new ArrayList<>(uniqueBatch.values());

        int savedCount = 0;
        int crmSyncedCount = 0;
        int filteredOut = 0;

        if (!freshCandidates.isEmpty()) {
            List<RawCandidate> batchSlice = freshCandidates.stream().limit(36).toList();
            Map<String, ClassifiedIntent> aiResults = classifyK12BatchWithGroq(batchSlice, region, o2iProfile);

            for (RawCandidate rc : batchSlice) {
                if (looksLikeRealEstateNoise(rc.title() + " " + rc.text())) {
                    filteredOut++;
                    continue;
                }
                ClassifiedIntent ci = aiResults.getOrDefault(rc.externalKey(), classifyK12WithRegex(rc, region));
                if (!ci.isSeeker()) {
                    filteredOut++;
                    continue;
                }
                if (!trackSet.isEmpty() && !"OTHER".equals(ci.bhkType()) && !trackSet.contains(ci.bhkType()) && !trackSet.contains("ALL")) {
                    filteredOut++;
                    continue;
                }
                if (!"ALL".equals(intentFilter) && !intentFilter.equalsIgnoreCase(ci.intentType())) {
                    filteredOut++;
                    continue;
                }

                String combinedCleanText = stripUrls(rc.title() + " " + rc.text());
                String resolvedPhone = hasText(ci.phone()) ? ci.phone().trim() : extractFirst(K12_PHONE_RX, combinedCleanText);
                String resolvedEmail = hasText(ci.email()) ? ci.email().trim() : extractFirst(EMAIL_RX, combinedCleanText);
                String resolvedName = resolveK12ClientName(ci.contactName(), rc.authorName(), rc.title());
                String areaResolved = hasText(ci.area()) ? ci.area().trim() : region;

                ScrapedLead entity = new ScrapedLead(UUID.randomUUID(), tenantId, rc.externalKey(), rc.source(), rc.title());
                entity.setSourceUrl(rc.sourceUrl());
                entity.setAuthorName(resolvedName);
                entity.setAuthorProfileUrl(rc.authorProfileUrl());
                entity.setContactEmail(resolvedEmail);
                entity.setContactPhone(resolvedPhone);
                entity.setSnippet(ci.summary().isBlank() ? snippet(rc.text(), 450) : ci.summary());
                entity.setCity(areaResolved);
                entity.setBhkType(ci.bhkType());
                entity.setIntentType(ci.intentType());
                entity.setBudget(ci.budget());
                entity.setUrgencyScore(ci.urgencyScore());
                entity.setStatus(ci.urgencyScore() >= 75 ? "HOT" : (ci.urgencyScore() >= 50 ? "WARM" : "COLD"));
                entity.setOutreachDraft(hasText(ci.outreachDraft())
                        ? ci.outreachDraft().trim()
                        : buildK12FallbackOutreachDraft(resolvedName, ci.bhkType(), ci.intentType(), areaResolved, rc.title()));
                entity.setPostedAt(rc.postedAt());

                ScrapedLead persisted = scrapedRepo.save(entity);
                savedCount++;

                if (autoSave) {
                    pushToCrm(persisted);
                    crmSyncedCount++;
                }
            }
        }

        String summary = String.format(
                "O2i.tech K12 Scan: %d candidates (%s) · Added %d new K-12 client leads (%d synced to CRM, %d non-client filtered).",
                rawCandidates.size(),
                sourcesUsed.isEmpty() ? "0 hits" : String.join(", ", sourcesUsed),
                savedCount, crmSyncedCount, filteredOut
        );

        cfg.setLastRunAt(Instant.now());
        cfg.setLastRunSummary(summary.length() <= 490 ? summary : summary.substring(0, 490));
        cfg.setUpdatedAt(Instant.now());
        configRepo.save(cfg);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("scannedCount", rawCandidates.size());
        out.put("addedCount", savedCount);
        out.put("crmSyncedCount", crmSyncedCount);
        out.put("filteredOutCount", filteredOut);
        out.put("sources", sourcesUsed);
        out.put("summary", summary);
        return out;
    }

    private String fetchO2iSiteProfile() {
        try {
            HttpRequest req = HttpRequest.newBuilder(URI.create(O2I_SITE_URL))
                    .timeout(Duration.ofSeconds(6))
                    .header("User-Agent", "Mozilla/5.0 (compatible; O2iPlatformBot/1.0)")
                    .GET()
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() >= 200 && resp.statusCode() < 300 && resp.body() != null) {
                String plain = resp.body()
                        .replaceAll("(?is)<script[^>]*>.*?</script>", " ")
                        .replaceAll("(?is)<style[^>]*>.*?</style>", " ")
                        .replaceAll("<[^>]+>", " ")
                        .replaceAll("\\s+", " ")
                        .trim();
                if (plain.length() > 120) {
                    return O2I_FALLBACK_PROFILE + " Website highlights from o2i.tech: " + snippet(plain, 700);
                }
            }
        } catch (Exception e) {
            log.debug("o2i.tech live snapshot skipped, using curated profile: {}", e.getMessage());
        }
        return O2I_FALLBACK_PROFILE;
    }

    private List<RawCandidate> fetchK12SerpClients(String apiKey, String region, String customKeywords, String intentFilter) {
        String geo = extractK12RegionNeedle(region);
        boolean isCanadaGeo = geo.toLowerCase(Locale.ROOT).contains("toronto")
                || geo.toLowerCase(Locale.ROOT).contains("canada")
                || geo.toLowerCase(Locale.ROOT).contains("ontario")
                || geo.toLowerCase(Locale.ROOT).contains("gta")
                || geo.toLowerCase(Locale.ROOT).contains("mississauga");
        String cityTerm = isCanadaGeo ? "Toronto Ontario" : geo;

        List<String> queries = new ArrayList<>();
        if (!"PARTNER".equals(intentFilter)) {
            // Concise high-yield queries (no deep nested OR chains that make Google return 0 hits)
            queries.add(cityTerm + " private school STEM robotics makerspace lab email contact");
            queries.add(cityTerm + " school principal \"STEM\" OR \"robotics\" OR \"virtual reality\" site:linkedin.com/in");
            queries.add(cityTerm + " K12 school virtual reality OR AR lab innovation makerspace");
            queries.add("Mississauga Oakville Markham private school STEM robotics innovation lab contact");
        }
        if (!"SCHOOL".equals(intentFilter)) {
            queries.add(cityTerm + " school board EdTech STEM director site:linkedin.com/in");
            queries.add("Ontario school board RFP OR tender \"STEM\" OR \"robotics\" OR \"virtual reality\" lab");
        }
        if (hasText(customKeywords)) {
            String firstKw = customKeywords.split(",")[0].trim();
            if (!firstKw.isBlank()) {
                queries.add(cityTerm + " " + firstKw + " school");
            }
        }

        List<List<RawCandidate>> buckets = new ArrayList<>();
        for (String q : queries) {
            List<RawCandidate> bucketHits = new ArrayList<>();
            try {
                String lowerReg = safe(region).toLowerCase(Locale.ROOT);
                String gl = isCanadaGeo || lowerReg.contains("canada") ? "ca"
                        : (lowerReg.contains("india") || lowerReg.contains("delhi") || lowerReg.contains("mumbai") || lowerReg.contains("bengaluru") ? "in" : "ca");
                String url = "https://serpapi.com/search.json?engine=google&gl=" + gl + "&hl=en&num=15&q="
                        + enc(q) + "&api_key=" + enc(apiKey);
                HttpRequest req = HttpRequest.newBuilder(URI.create(url))
                        .timeout(Duration.ofSeconds(18))
                        .header("Accept", "application/json")
                        .GET()
                        .build();
                HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
                if (resp.statusCode() != 200) {
                    log.warn("SerpAPI K12 HTTP {} for query [{}]", resp.statusCode(), q);
                    continue;
                }

                JsonNode organic = objectMapper.readTree(resp.body()).path("organic_results");
                if (!organic.isArray()) continue;

                for (JsonNode item : organic) {
                    String link = item.path("link").asText("").trim();
                    String title = item.path("title").asText("").trim();
                    String snippet = item.path("snippet").asText("").trim();
                    if (link.isBlank() || title.isBlank() || isJunkK12Url(link)) continue;
                    String platform = detectK12PlatformLabel(link);
                    String author = extractK12AuthorName(link, title);
                    bucketHits.add(new RawCandidate(
                            "k12web:" + Integer.toHexString(link.hashCode()),
                            platform,
                            link,
                            author,
                            link,
                            title,
                            snippet,
                            Instant.now()
                    ));
                }
            } catch (Exception e) {
                log.warn("SerpAPI K12 scan skipped: {}", e.getMessage());
            }
            if (!bucketHits.isEmpty()) buckets.add(bucketHits);
        }

        // Also pull global K-12 EdTech Reddit posts across the past year so list is always populated even when SerpAPI quota is low
        List<RawCandidate> globalReddit = fetchK12RedditGlobalSearch(cityTerm);
        if (!globalReddit.isEmpty()) buckets.add(globalReddit);

        return interleaveCandidates(buckets);
    }

    private List<RawCandidate> fetchK12RedditGlobalSearch(String cityTerm) {
        List<RawCandidate> out = new ArrayList<>();
        try {
            String query = "(\"virtual reality\" OR \"AR VR\" OR \"STEM lab\" OR \"robotics lab\" OR makerspace) (school OR classroom OR K12 OR principal OR teacher)";
            String url = "https://www.reddit.com/search.json?q=" + enc(query) + "&sort=new&t=year&limit=20";
            HttpRequest req = HttpRequest.newBuilder(URI.create(url))
                    .timeout(Duration.ofSeconds(15))
                    .header("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36")
                    .header("Accept", "application/json")
                    .GET()
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) return out;
            JsonNode children = objectMapper.readTree(resp.body()).path("data").path("children");
            if (!children.isArray()) return out;
            for (JsonNode child : children) {
                JsonNode d = child.path("data");
                String id = d.path("id").asText("");
                String sub = d.path("subreddit").asText("edtech");
                String title = d.path("title").asText("").trim();
                String body = d.path("selftext").asText("").trim();
                String author = d.path("author").asText("").trim();
                String permalink = d.path("permalink").asText("");
                long createdUtc = d.path("created_utc").asLong(0L);
                if (id.isBlank() || title.isBlank() || "[deleted]".equalsIgnoreCase(author) || "AutoModerator".equalsIgnoreCase(author)) continue;
                if (looksLikeRealEstateNoise(title + " " + body)) continue;
                String postUrl = permalink.startsWith("http") ? permalink : ("https://www.reddit.com" + permalink);
                String profileUrl = !author.isBlank() ? ("https://www.reddit.com/user/" + author) : postUrl;
                Instant postedAt = createdUtc > 0 ? Instant.ofEpochSecond(createdUtc) : Instant.now();
                out.add(new RawCandidate("reddit:" + id, "Reddit r/" + sub, postUrl, "u/" + author, profileUrl, title, body, postedAt));
            }
        } catch (Exception e) {
            log.debug("Global K12 Reddit search skipped: {}", e.getMessage());
        }
        return out;
    }

    private List<RawCandidate> fetchK12RedditPosts(String subreddit) {
        List<RawCandidate> out = new ArrayList<>();
        try {
            String query = "AR OR VR OR \"virtual reality\" OR robotics OR STEM OR makerspace";
            String url = "https://www.reddit.com/r/" + enc(subreddit)
                    + "/search.json?q=" + enc(query)
                    + "&restrict_sr=1&sort=new&t=year&limit=20";
            HttpRequest req = HttpRequest.newBuilder(URI.create(url))
                    .timeout(Duration.ofSeconds(15))
                    .header("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36")
                    .header("Accept", "application/json")
                    .GET()
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) return out;

            JsonNode children = objectMapper.readTree(resp.body()).path("data").path("children");
            if (!children.isArray()) return out;
            for (JsonNode child : children) {
                JsonNode d = child.path("data");
                String id = d.path("id").asText("");
                String title = d.path("title").asText("").trim();
                String body = d.path("selftext").asText("").trim();
                String author = d.path("author").asText("").trim();
                String permalink = d.path("permalink").asText("");
                long createdUtc = d.path("created_utc").asLong(0L);
                if (id.isBlank() || title.isBlank() || "[deleted]".equalsIgnoreCase(author) || "AutoModerator".equalsIgnoreCase(author)) {
                    continue;
                }
                String postUrl = permalink.startsWith("http") ? permalink : ("https://www.reddit.com" + permalink);
                String profileUrl = !author.isBlank() ? ("https://www.reddit.com/user/" + author) : postUrl;
                Instant postedAt = createdUtc > 0 ? Instant.ofEpochSecond(createdUtc) : Instant.now();
                out.add(new RawCandidate("reddit:" + id, "Reddit r/" + subreddit, postUrl, "u/" + author, profileUrl, title, body, postedAt));
            }
        } catch (Exception e) {
            log.debug("K12 Reddit scrape skipped on r/{}: {}", subreddit, e.getMessage());
        }
        return out;
    }

    private Map<String, ClassifiedIntent> classifyK12BatchWithGroq(List<RawCandidate> batch, String region, String o2iProfile) {
        Map<String, ClassifiedIntent> out = new LinkedHashMap<>();
        String sys = "You are a B2B EdTech Lead Qualifier for O2i (Oxygen to Innovation — https://o2i.tech/). "
                + "Company Profile: " + o2iProfile + "\n"
                + "For each web/social result, decide if it represents a genuine K-12 client opportunity for O2i K12 AR/VR: "
                + "e.g., CBSE/ICSE/IB/International Schools, School Principals/Directors/Coordinators, School Groups/Trusts, EdTech Procurement/Tenders/RFPs, or educators looking for AR/VR Labs, STEM Robotics Labs, VR Curriculum, or Atal Tinkering / NEP 2020 Labs. "
                + "Mark isSeeker=false ONLY for unrelated consumer VR gaming, competitor ads selling kits without school context, or spam/irrelevant articles. "
                + "Extract exact School/Principal name, phone number, or email if present in text (NEVER invent phone numbers or emails; leave empty if absent). "
                + "Classify segment into one of: AR_VR_LAB, STEM_ROBOTICS, VR_CURRICULUM, ATL_NEP_LAB, OTHER. "
                + "Classify clientType into: SCHOOL (individual school/principal/educator) or PARTNER (school chain/group/distributor/RFP tender). "
                + "Write a warm, tailored 2-sentence `outreachDraft` introducing O2i (o2i.tech) K-12 AR/VR & STEM Labs for their school/team. "
                + "Return ONLY JSON: {\"items\": [{\"key\": \"...\", \"isSeeker\": true/false, \"contactName\": \"school or decision maker name\", \"phone\": \"\", \"email\": \"\", \"segment\": \"AR_VR_LAB\"|\"STEM_ROBOTICS\"|\"VR_CURRICULUM\"|\"ATL_NEP_LAB\"|\"OTHER\", \"clientType\": \"SCHOOL\"|\"PARTNER\", \"area\": \"city/state\", \"budget\": \"est budget if mentioned\", \"urgencyScore\": 0-100, \"summary\": \"1-sentence K12 opportunity\", \"outreachDraft\": \"...\"}]}.";

        for (int start = 0; start < batch.size(); start += 15) {
            List<RawCandidate> chunk = batch.subList(start, Math.min(start + 15, batch.size()));
            try {
                StringBuilder itemsTxt = new StringBuilder();
                for (int i = 0; i < chunk.size(); i++) {
                    RawCandidate rc = chunk.get(i);
                    itemsTxt.append("[").append(i).append("] KEY=").append(rc.externalKey())
                            .append(" | SOURCE=").append(rc.source())
                            .append(" | URL=").append(rc.sourceUrl())
                            .append(" | AUTHOR=").append(rc.authorName())
                            .append(" | TITLE=").append(rc.title())
                            .append(" | TEXT=").append(snippet(rc.text(), 360))
                            .append("\n");
                }
                JsonNode res = groq.generateStructuredJson(sys, itemsTxt.toString());
                JsonNode items = res.path("items");
                if (items.isArray()) {
                    for (JsonNode it : items) {
                        String key = it.path("key").asText("");
                        if (key.isBlank()) continue;
                        out.put(key, new ClassifiedIntent(
                                it.path("isSeeker").asBoolean(true),
                                it.path("contactName").asText("").trim(),
                                it.path("phone").asText("").trim(),
                                it.path("email").asText("").trim(),
                                normalizeK12Segment(it.path("segment").asText("AR_VR_LAB")),
                                normalizeK12Intent(it.path("clientType").asText("SCHOOL")),
                                it.path("area").asText(region),
                                it.path("budget").asText(""),
                                Math.max(15, Math.min(100, it.path("urgencyScore").asInt(72))),
                                it.path("summary").asText(""),
                                it.path("outreachDraft").asText("").trim()
                        ));
                    }
                }
            } catch (Exception e) {
                log.debug("Groq K12 chunk fallback to regex: {}", e.getMessage());
            }
        }
        return out;
    }

    private ClassifiedIntent classifyK12WithRegex(RawCandidate rc, String region) {
        String cleanText = stripUrls(rc.title() + " " + rc.text());
        String lower = cleanText.toLowerCase(Locale.ROOT);
        boolean isClient = !looksLikeRealEstateNoise(lower) && (
                lower.contains("school") || lower.contains("principal") || lower.contains("k12")
                || lower.contains("k-12") || lower.contains("academy") || lower.contains("collegiate")
                || lower.contains("montessori") || lower.contains("cbse") || lower.contains("icse")
                || lower.contains("atal tinkering") || lower.contains("stem") || lower.contains("robotics")
                || lower.contains("makerspace") || lower.contains("classroom") || lower.contains("virtual reality")
                || lower.contains("edtech") || lower.contains("curriculum") || lower.contains("board")
                || lower.contains("tender") || lower.contains("rfp")
        );

        String segment = "AR_VR_LAB";
        if (lower.contains("atal") || lower.contains("tinkering") || lower.contains("nep") || lower.contains("makerspace")) segment = "ATL_NEP_LAB";
        else if (lower.contains("robotics") || lower.contains("iot") || lower.contains("stem")) segment = "STEM_ROBOTICS";
        else if (lower.contains("curriculum") || lower.contains("course") || lower.contains("kit") || lower.contains("headset")) segment = "VR_CURRICULUM";

        boolean isPartner = lower.contains("tender") || lower.contains("rfp") || lower.contains("group of schools")
                || lower.contains("school board") || lower.contains("district") || lower.contains("school chain")
                || lower.contains("distributor") || lower.contains("vendor") || lower.contains("procurement")
                || lower.contains("trust");
        String clientType = isPartner ? "PARTNER" : "SCHOOL";

        String phone = extractFirst(K12_PHONE_RX, cleanText);
        String email = extractFirst(EMAIL_RX, cleanText);
        String name = resolveK12ClientName("", rc.authorName(), rc.title());
        String area = extractK12RegionNeedle(region);
        String budget = extractFirst(BUDGET_RX, cleanText);
        int score = isClient ? (!email.isBlank() || !phone.isBlank() || isPartner ? 82 : 68) : 25;
        String draft = buildK12FallbackOutreachDraft(name, segment, clientType, area, rc.title());
        return new ClassifiedIntent(isClient, name, phone, email, segment, clientType, area, budget, score, snippet(rc.text(), 220), draft);
    }

    private static String buildK12FallbackOutreachDraft(String name, String segment, String clientType, String area, String title) {
        String greet = hasText(name) && !name.startsWith("u/") && !name.contains("K-12")
                ? name.split("[-|@(]")[0].trim()
                : "Principal / Team";
        String solution = switch (safe(segment)) {
            case "STEM_ROBOTICS" -> "AI, IoT & App-Based STEM Robotics Labs";
            case "VR_CURRICULUM" -> "Hands-On Virtual Reality Course Junior & DIY STEM Kits";
            case "ATL_NEP_LAB" -> "NEP 2020 & Atal Tinkering (ATL) AR/VR Innovation Labs";
            default -> "Turnkey K-12 AR/VR Classroom Labs";
        };
        return "Hello " + greet + ", we at O2i (Oxygen to Innovation — https://o2i.tech/) help K-12, IB & STEM schools launch "
                + solution + " where students learn science, coding, and emerging tech hands-on. Happy to share a 2-minute live demo deck & lab pricing for your campus"
                + (hasText(area) ? " in " + area : "") + "!";
    }

    private static String resolveK12ClientName(String groqName, String authorHandle, String title) {
        if (hasText(groqName) && !"unknown".equalsIgnoreCase(groqName.trim())) {
            return groqName.trim();
        }
        if (hasText(authorHandle) && !"Toronto Home Seeker".equalsIgnoreCase(authorHandle)) {
            return authorHandle.trim();
        }
        if (hasText(title)) {
            String clean = title.split("\\|| - ")[0].trim();
            if (!clean.isBlank()) return clean.length() <= 90 ? clean : clean.substring(0, 90);
        }
        return "K-12 School Prospect";
    }

    private static String extractK12RegionNeedle(String region) {
        if (!hasText(region)) return "Toronto";
        String clean = region.replace(", Canada", "").trim();
        int idx = clean.indexOf('(');
        String base = idx > 0 ? clean.substring(0, idx).trim() : clean.trim();
        return base.isBlank() ? "Toronto" : base;
    }

    private static String detectK12PlatformLabel(String url) {
        String l = safe(url).toLowerCase(Locale.ROOT);
        if (l.contains("linkedin.com/in/")) return "LinkedIn Profile";
        if (l.contains("linkedin.com/")) return "LinkedIn";
        if (l.contains("facebook.com")) return "Facebook";
        if (l.contains("reddit.com")) return "Reddit";
        if (l.contains("quora.com")) return "Quora";
        if (l.contains("gem.gov") || l.contains("tenders")) return "Tender / RFP";
        return "School / Web";
    }

    private static String extractK12AuthorName(String link, String title) {
        String l = safe(link).toLowerCase(Locale.ROOT);
        if (l.contains("linkedin.com")) {
            if (title != null && title.contains(" - ")) {
                return title.split(" - ")[0].trim();
            }
            if (title != null && title.contains("|")) {
                return title.split("\\|")[0].trim();
            }
        }
        if (title != null && title.contains("|")) {
            return title.split("\\|")[0].trim();
        }
        if (title != null && title.contains(" - ")) {
            return title.split(" - ")[0].trim();
        }
        return extractWebAuthorOrHost(link);
    }

    private static boolean isLegacyRealEstateRow(ScrapedLead s) {
        String b = safe(s.getBhkType()).toUpperCase(Locale.ROOT);
        String i = safe(s.getIntentType()).toUpperCase(Locale.ROOT);
        return "1BHK".equals(b) || "2BHK".equals(b) || "3BHK".equals(b) || "STUDIO".equals(b)
                || "BUY".equals(i) || "RENT".equals(i) || "INVEST".equals(i);
    }

    private static boolean looksLikeRealEstateNoise(String txt) {
        String l = safe(txt).toLowerCase(Locale.ROOT);
        return l.contains("1bhk") || l.contains("2bhk") || l.contains("3bhk")
                || l.contains("1 bedroom") || l.contains("2 bedroom") || l.contains("3 bedroom")
                || l.contains("re/max") || l.contains("remax") || l.contains("torontorenting")
                || l.contains("torontorealestate") || l.contains("mls#") || l.contains("for rent")
                || l.contains("condo") || l.contains("townhouse") || l.contains("detached home")
                || l.contains("apartment for rent");
    }

    private static boolean isJunkK12Url(String link) {
        String l = safe(link).toLowerCase(Locale.ROOT);
        return l.contains("youtube.com") || l.contains("tiktok.com") || l.contains("pinterest.")
                || l.contains("amazon.") || l.contains("flipkart.") || l.contains("naukri.com")
                || l.contains("indeed.com") || l.contains("glassdoor.") || l.contains("wikipedia.org")
                || l.contains("o2i.tech");
    }

    private static String normalizeK12Segment(String s) {
        String u = s != null ? s.trim().toUpperCase(Locale.ROOT) : "AR_VR_LAB";
        if (u.contains("ATL") || u.contains("NEP")) return "ATL_NEP_LAB";
        if (u.contains("STEM") || u.contains("ROBOT") || u.contains("IOT")) return "STEM_ROBOTICS";
        if (u.contains("CURRICULUM") || u.contains("KIT") || u.contains("COURSE")) return "VR_CURRICULUM";
        if (u.contains("AR") || u.contains("VR")) return "AR_VR_LAB";
        return "OTHER";
    }

    private static String normalizeK12Intent(String s) {
        String u = s != null ? s.trim().toUpperCase(Locale.ROOT) : "SCHOOL";
        if (u.contains("PARTNER") || u.contains("CHAIN") || u.contains("RFP") || u.contains("TENDER") || u.contains("DIST")) return "PARTNER";
        return "SCHOOL";
    }
}
