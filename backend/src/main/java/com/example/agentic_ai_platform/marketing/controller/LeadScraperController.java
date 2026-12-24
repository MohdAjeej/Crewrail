package com.example.agentic_ai_platform.marketing.controller;

import com.example.agentic_ai_platform.marketing.entity.LeadScraperConfig;
import com.example.agentic_ai_platform.marketing.entity.ScrapedLead;
import com.example.agentic_ai_platform.marketing.repository.LeadScraperConfigRepository;
import com.example.agentic_ai_platform.marketing.repository.ScrapedLeadRepository;
import com.example.agentic_ai_platform.marketing.service.TorontoLeadScraperService;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/marketing/lead-scraper")
public class LeadScraperController {

    private final ScrapedLeadRepository scrapedRepo;
    private final LeadScraperConfigRepository configRepo;
    private final TorontoLeadScraperService scraperService;

    public LeadScraperController(
            ScrapedLeadRepository scrapedRepo,
            LeadScraperConfigRepository configRepo,
            TorontoLeadScraperService scraperService) {
        this.scrapedRepo = scrapedRepo;
        this.configRepo = configRepo;
        this.scraperService = scraperService;
    }

    @GetMapping("/config")
    public Map<String, Object> getConfig(JwtAuthenticationToken auth) {
        return toConfigDto(scraperService.getOrCreateConfig(tenantId(auth)));
    }

    @PutMapping("/config")
    public Map<String, Object> updateConfig(@RequestBody Map<String, Object> body, JwtAuthenticationToken auth) {
        LeadScraperConfig cfg = scraperService.getOrCreateConfig(tenantId(auth));
        if (body.get("enabled") != null) cfg.setEnabled(Boolean.parseBoolean(body.get("enabled").toString()));
        if (body.get("city") != null && !body.get("city").toString().isBlank()) cfg.setCity(body.get("city").toString().trim());
        if (body.get("bhkTypes") != null) cfg.setBhkTypes(body.get("bhkTypes").toString().trim());
        if (body.get("intentType") != null) cfg.setIntentType(body.get("intentType").toString().trim().toUpperCase(Locale.ROOT));
        if (body.get("subreddits") != null) cfg.setSubreddits(body.get("subreddits").toString().trim());
        if (body.get("customKeywords") != null) cfg.setCustomKeywords(body.get("customKeywords").toString().trim());
        if (body.get("autoSaveToCrm") != null) cfg.setAutoSaveToCrm(Boolean.parseBoolean(body.get("autoSaveToCrm").toString()));
        cfg.setUpdatedAt(Instant.now());
        return toConfigDto(configRepo.save(cfg));
    }

    @PostMapping("/scan-now")
    public Map<String, Object> scanNow(@RequestBody(required = false) Map<String, Object> body, JwtAuthenticationToken auth) {
        return scraperService.scanNow(tenantId(auth), body);
    }

    @GetMapping("/results")
    public Map<String, Object> listResults(
            @RequestParam(required = false) String bhk,
            @RequestParam(required = false) String intent,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String sort,
            JwtAuthenticationToken auth) {
        UUID tenant = tenantId(auth);
        boolean k12 = TorontoLeadScraperService.isK12Tenant(tenant);
        LeadScraperConfig cfg = scraperService.getOrCreateConfig(tenant);
        List<ScrapedLead> rawAll = scrapedRepo.findAllByTenantIdOrderByCreatedAtDesc(tenant);
        List<ScrapedLead> all = k12
                ? rawAll.stream()
                        .filter(s -> !List.of("1BHK", "2BHK", "3BHK", "STUDIO").contains(safe(s.getBhkType()).toUpperCase(Locale.ROOT)))
                        .filter(s -> !List.of("BUY", "RENT", "INVEST").contains(safe(s.getIntentType()).toUpperCase(Locale.ROOT)))
                        .toList()
                : rawAll;
        if (k12 && all.isEmpty() && cfg.getLastRunAt() == null) {
            try {
                scraperService.scanNow(tenant, null);
                rawAll = scrapedRepo.findAllByTenantIdOrderByCreatedAtDesc(tenant);
                all = rawAll.stream()
                        .filter(s -> !List.of("1BHK", "2BHK", "3BHK", "STUDIO").contains(safe(s.getBhkType()).toUpperCase(Locale.ROOT)))
                        .filter(s -> !List.of("BUY", "RENT", "INVEST").contains(safe(s.getIntentType()).toUpperCase(Locale.ROOT)))
                        .toList();
            } catch (Exception ignored) {}
        }

        long count1 = all.stream().filter(s -> "1BHK".equals(s.getBhkType())).count();
        long count2 = all.stream().filter(s -> "2BHK".equals(s.getBhkType())).count();
        long count3 = all.stream().filter(s -> "3BHK".equals(s.getBhkType())).count();
        long buyCount = all.stream().filter(s -> "BUY".equalsIgnoreCase(s.getIntentType()) || "INVEST".equalsIgnoreCase(s.getIntentType())).count();
        long rentCount = all.stream().filter(s -> "RENT".equalsIgnoreCase(s.getIntentType())).count();

        long arVrCount = all.stream().filter(s -> "AR_VR_LAB".equals(s.getBhkType())).count();
        long stemCount = all.stream().filter(s -> "STEM_ROBOTICS".equals(s.getBhkType())).count();
        long vrCurrCount = all.stream().filter(s -> "VR_CURRICULUM".equals(s.getBhkType())).count();
        long atlCount = all.stream().filter(s -> "ATL_NEP_LAB".equals(s.getBhkType())).count();
        long schoolCount = all.stream().filter(s -> "SCHOOL".equalsIgnoreCase(s.getIntentType())).count();
        long partnerCount = all.stream().filter(s -> "PARTNER".equalsIgnoreCase(s.getIntentType())).count();

        long hot = all.stream().filter(s -> "HOT".equals(s.getStatus())).count();
        long synced = all.stream().filter(ScrapedLead::isSavedToCrm).count();

        String bhkFilter = bhk != null ? bhk.trim().toUpperCase(Locale.ROOT) : "";
        String intentFilter = intent != null ? intent.trim().toUpperCase(Locale.ROOT) : "";
        String needle = q != null ? q.trim().toLowerCase(Locale.ROOT) : "";
        String sortKey = sort != null ? sort.trim().toUpperCase(Locale.ROOT) : "NEWEST";

        java.util.Comparator<ScrapedLead> cmp = switch (sortKey) {
            case "BUY_FIRST" -> java.util.Comparator
                    .<ScrapedLead>comparingInt(s -> ("BUY".equalsIgnoreCase(s.getIntentType()) || "INVEST".equalsIgnoreCase(s.getIntentType())) ? 0 : 1)
                    .thenComparing(java.util.Comparator.comparingInt(ScrapedLead::getUrgencyScore).reversed())
                    .thenComparing(ScrapedLead::getCreatedAt, java.util.Comparator.reverseOrder());
            case "RENT_FIRST" -> java.util.Comparator
                    .<ScrapedLead>comparingInt(s -> "RENT".equalsIgnoreCase(s.getIntentType()) ? 0 : 1)
                    .thenComparing(java.util.Comparator.comparingInt(ScrapedLead::getUrgencyScore).reversed())
                    .thenComparing(ScrapedLead::getCreatedAt, java.util.Comparator.reverseOrder());
            case "SCHOOL_FIRST" -> java.util.Comparator
                    .<ScrapedLead>comparingInt(s -> "SCHOOL".equalsIgnoreCase(s.getIntentType()) ? 0 : 1)
                    .thenComparing(java.util.Comparator.comparingInt(ScrapedLead::getUrgencyScore).reversed())
                    .thenComparing(ScrapedLead::getCreatedAt, java.util.Comparator.reverseOrder());
            case "PARTNER_FIRST" -> java.util.Comparator
                    .<ScrapedLead>comparingInt(s -> "PARTNER".equalsIgnoreCase(s.getIntentType()) ? 0 : 1)
                    .thenComparing(java.util.Comparator.comparingInt(ScrapedLead::getUrgencyScore).reversed())
                    .thenComparing(ScrapedLead::getCreatedAt, java.util.Comparator.reverseOrder());
            case "HOT_FIRST" -> java.util.Comparator
                    .<ScrapedLead>comparingInt(ScrapedLead::getUrgencyScore).reversed()
                    .thenComparing(ScrapedLead::getCreatedAt, java.util.Comparator.reverseOrder());
            default -> java.util.Comparator.comparing(ScrapedLead::getCreatedAt, java.util.Comparator.reverseOrder());
        };

        List<Map<String, Object>> filtered = all.stream()
                .filter(s -> bhkFilter.isBlank() || "ALL".equals(bhkFilter) || bhkFilter.equals(s.getBhkType()))
                .filter(s -> {
                    if (intentFilter.isBlank() || "ALL".equals(intentFilter)) return true;
                    if ("BUY".equals(intentFilter)) {
                        return "BUY".equalsIgnoreCase(s.getIntentType()) || "INVEST".equalsIgnoreCase(s.getIntentType());
                    }
                    return intentFilter.equalsIgnoreCase(s.getIntentType());
                })
                .filter(s -> needle.isBlank()
                        || (s.getTitle() + " " + safe(s.getSnippet()) + " " + safe(s.getCity()) + " " + safe(s.getAuthorName()))
                                .toLowerCase(Locale.ROOT).contains(needle))
                .sorted(cmp)
                .map(this::toLeadDto)
                .toList();

        Map<String, Object> out = new LinkedHashMap<>();
        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("mode", k12 ? "K12_AR_VR" : "REAL_ESTATE");
        stats.put("total", all.size());
        stats.put("bhk1", count1);
        stats.put("bhk2", count2);
        stats.put("bhk3", count3);
        stats.put("buy", buyCount);
        stats.put("rent", rentCount);
        stats.put("arVrLab", arVrCount);
        stats.put("stemRobotics", stemCount);
        stats.put("vrCurriculum", vrCurrCount);
        stats.put("atlNep", atlCount);
        stats.put("schools", schoolCount);
        stats.put("partners", partnerCount);
        stats.put("hot", hot);
        stats.put("syncedToCrm", synced);
        out.put("stats", stats);
        out.put("items", filtered);
        return out;
    }

    @PostMapping("/results/{id}/save-to-crm")
    public Map<String, Object> saveOneToCrm(@PathVariable UUID id, JwtAuthenticationToken auth) {
        ScrapedLead sl = scrapedRepo.findByIdAndTenantId(id, tenantId(auth))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Scraped lead not found"));
        scraperService.pushToCrm(sl);
        return toLeadDto(sl);
    }

    @PostMapping("/results/{id}/draft-message")
    public Map<String, Object> updateOrGenerateDraft(
            @PathVariable UUID id,
            @RequestBody(required = false) Map<String, Object> body,
            JwtAuthenticationToken auth) {
        boolean regen = body == null || Boolean.TRUE.equals(body.get("regenerate")) || body.get("outreachDraft") == null;
        String custom = body != null && body.get("outreachDraft") != null ? body.get("outreachDraft").toString() : null;
        try {
            ScrapedLead updated = scraperService.updateOrRegenerateDraft(tenantId(auth), id, custom, regen);
            return toLeadDto(updated);
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, e.getMessage());
        }
    }

    @PostMapping("/save-all-to-crm")
    public Map<String, Object> saveAllToCrm(JwtAuthenticationToken auth) {
        UUID tenant = tenantId(auth);
        int added = 0;
        for (ScrapedLead sl : scrapedRepo.findAllByTenantIdOrderByCreatedAtDesc(tenant)) {
            if (!sl.isSavedToCrm()) {
                scraperService.pushToCrm(sl);
                added++;
            }
        }
        return Map.of("synced", added);
    }

    @DeleteMapping("/results/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteOne(@PathVariable UUID id, JwtAuthenticationToken auth) {
        scrapedRepo.findByIdAndTenantId(id, tenantId(auth)).ifPresent(scrapedRepo::delete);
    }

    @GetMapping(value = "/export-csv", produces = "text/csv")
    public ResponseEntity<byte[]> exportCsv(
            @RequestParam(required = false) String bhk,
            @RequestParam(required = false) String intent,
            JwtAuthenticationToken auth) {
        UUID tenant = tenantId(auth);
        String bhkFilter = bhk != null ? bhk.trim().toUpperCase(Locale.ROOT) : "";
        String intentFilter = intent != null ? intent.trim().toUpperCase(Locale.ROOT) : "";

        List<ScrapedLead> items = scrapedRepo.findAllByTenantIdOrderByCreatedAtDesc(tenant).stream()
                .filter(s -> bhkFilter.isBlank() || "ALL".equals(bhkFilter) || bhkFilter.equals(s.getBhkType()))
                .filter(s -> intentFilter.isBlank() || "ALL".equals(intentFilter) || intentFilter.equals(s.getIntentType()))
                .toList();

        boolean k12 = TorontoLeadScraperService.isK12Tenant(tenant);
        StringBuilder csv = new StringBuilder();
        csv.append(k12
                ? "Client / School Name,Solution Track,Client Type,City/Region,Est. Budget,Urgency,Status,Source,Email,Phone,Title,Summary,URL\n"
                : "Prospect Name,BHK Type,Intent,Area/City,Budget,Urgency,Status,Source,Email,Phone,Title,Summary,Post URL\n");
        for (ScrapedLead s : items) {
            csv.append(csvCell(s.getAuthorName())).append(',')
                    .append(csvCell(s.getBhkType())).append(',')
                    .append(csvCell(s.getIntentType())).append(',')
                    .append(csvCell(s.getCity())).append(',')
                    .append(csvCell(s.getBudget())).append(',')
                    .append(s.getUrgencyScore()).append(',')
                    .append(csvCell(s.getStatus())).append(',')
                    .append(csvCell(s.getSource())).append(',')
                    .append(csvCell(s.getContactEmail())).append(',')
                    .append(csvCell(s.getContactPhone())).append(',')
                    .append(csvCell(s.getTitle())).append(',')
                    .append(csvCell(s.getSnippet())).append(',')
                    .append(csvCell(s.getSourceUrl())).append('\n');
        }

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.parseMediaType("text/csv; charset=utf-8"));
        headers.set(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\""
                + (k12 ? "o2i-k12-arvr-clients.csv" : "toronto-real-estate-leads.csv") + "\"");
        return new ResponseEntity<>(csv.toString().getBytes(StandardCharsets.UTF_8), headers, HttpStatus.OK);
    }

    private Map<String, Object> toConfigDto(LeadScraperConfig cfg) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("mode", TorontoLeadScraperService.isK12Tenant(cfg.getTenantId()) ? "K12_AR_VR" : "REAL_ESTATE");
        m.put("enabled", cfg.isEnabled());
        m.put("city", cfg.getCity());
        m.put("bhkTypes", cfg.getBhkTypes());
        m.put("intentType", cfg.getIntentType());
        m.put("subreddits", cfg.getSubreddits());
        m.put("customKeywords", safe(cfg.getCustomKeywords()));
        m.put("autoSaveToCrm", cfg.isAutoSaveToCrm());
        m.put("lastRunAt", cfg.getLastRunAt() != null ? cfg.getLastRunAt().toString() : null);
        m.put("lastRunSummary", safe(cfg.getLastRunSummary()));
        return m;
    }

    private Map<String, Object> toLeadDto(ScrapedLead s) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", s.getId().toString());
        m.put("source", s.getSource());
        m.put("sourceUrl", safe(s.getSourceUrl()));
        m.put("authorName", safe(s.getAuthorName()));
        m.put("authorProfileUrl", safe(s.getAuthorProfileUrl()));
        m.put("contactEmail", safe(s.getContactEmail()));
        m.put("contactPhone", safe(s.getContactPhone()));
        m.put("title", s.getTitle());
        m.put("snippet", safe(s.getSnippet()));
        m.put("outreachDraft", safe(s.getOutreachDraft()));
        m.put("city", safe(s.getCity()));
        m.put("bhkType", s.getBhkType());
        m.put("intentType", s.getIntentType());
        m.put("budget", safe(s.getBudget()));
        m.put("urgencyScore", s.getUrgencyScore());
        m.put("status", s.getStatus());
        m.put("savedToCrm", s.isSavedToCrm());
        m.put("postedAt", s.getPostedAt() != null ? s.getPostedAt().toString() : null);
        m.put("createdAt", s.getCreatedAt() != null ? s.getCreatedAt().toString() : "");
        return m;
    }

    private static String csvCell(String s) {
        if (s == null) return "\"\"";
        return "\"" + s.replace("\"", "\"\"").replace("\r", " ").replace("\n", " ") + "\"";
    }

    private static String safe(String s) { return s == null ? "" : s; }

    private UUID tenantId(JwtAuthenticationToken auth) {
        try {
            return UUID.fromString(auth.getToken().getClaimAsString("tenant_id"));
        } catch (RuntimeException e) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Token has no valid tenant_id claim");
        }
    }
}
