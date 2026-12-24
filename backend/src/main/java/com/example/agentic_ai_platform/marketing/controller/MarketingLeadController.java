package com.example.agentic_ai_platform.marketing.controller;

import com.example.agentic_ai_platform.marketing.entity.MarketingLead;
import com.example.agentic_ai_platform.marketing.entity.MarketingLeadCategory;
import com.example.agentic_ai_platform.marketing.entity.MarketingLeadChannel;
import com.example.agentic_ai_platform.marketing.entity.MarketingLeadInteraction;
import com.example.agentic_ai_platform.marketing.repository.MarketingLeadCategoryRepository;
import com.example.agentic_ai_platform.marketing.repository.MarketingLeadChannelRepository;
import com.example.agentic_ai_platform.marketing.repository.MarketingLeadInteractionRepository;
import com.example.agentic_ai_platform.marketing.repository.MarketingLeadRepository;
import com.example.agentic_ai_platform.marketing.service.TorontoLeadScraperService;
import java.io.StringReader;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.apache.commons.csv.CSVFormat;
import org.apache.commons.csv.CSVParser;
import org.apache.commons.csv.CSVRecord;
import org.apache.commons.csv.DuplicateHeaderMode;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.transaction.annotation.Transactional;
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
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/marketing/leads")
public class MarketingLeadController {

    private final MarketingLeadRepository leadRepository;
    private final MarketingLeadCategoryRepository categoryRepository;
    private final MarketingLeadChannelRepository channelRepository;
    private final MarketingLeadInteractionRepository interactionRepository;

    public record TaxonomyRequest(String name, String color, String description) {}

    public record LeadRequest(
            String name,
            String company,
            String designation,
            String email,
            String phone,
            String linkedinUrl,
            String categoryId,
            String categoryName,
            String interest,
            String referenceChannelId,
            String referenceChannelName,
            String referrerName,
            String status,
            String pipeline,
            Integer score,
            String value,
            String nextFollowUp,
            String assignedTo,
            String notes
    ) {}

    public record InteractionRequest(String type, String note) {}

    public MarketingLeadController(
            MarketingLeadRepository leadRepository,
            MarketingLeadCategoryRepository categoryRepository,
            MarketingLeadChannelRepository channelRepository,
            MarketingLeadInteractionRepository interactionRepository) {
        this.leadRepository = leadRepository;
        this.categoryRepository = categoryRepository;
        this.channelRepository = channelRepository;
        this.interactionRepository = interactionRepository;
    }

    private void ensureDefaultTaxonomy(UUID tenant) {
        boolean k12 = TorontoLeadScraperService.isK12Tenant(tenant);
        if (categoryRepository.findAllByTenantIdOrderByCreatedAtAsc(tenant).isEmpty()) {
            synchronized (("cat-" + tenant).intern()) {
                if (categoryRepository.findAllByTenantIdOrderByCreatedAtAsc(tenant).isEmpty()) {
                    if (k12) {
                        categoryRepository.save(new MarketingLeadCategory(UUID.randomUUID(), tenant, "K12 - AR/VR Classroom Lab", "#2563EB", "Turnkey K-12 AR/VR classroom setups & immersive labs"));
                        categoryRepository.save(new MarketingLeadCategory(UUID.randomUUID(), tenant, "K12 - STEM & Robotics Lab", "#7C3AED", "AI, IoT & app-based STEM robotics labs for schools"));
                        categoryRepository.save(new MarketingLeadCategory(UUID.randomUUID(), tenant, "K12 - VR Curriculum & DIY Kits", "#0D9488", "Hands-on VR Junior & DIY STEM learning kits"));
                        categoryRepository.save(new MarketingLeadCategory(UUID.randomUUID(), tenant, "K12 - Atal Tinkering & NEP Lab", "#D97706", "Innovation makerspaces, NEP & district school labs"));
                    } else {
                        categoryRepository.save(new MarketingLeadCategory(UUID.randomUUID(), tenant, "Command Center Vehicles", "#2563EB", "Mobile command vehicles & field units"));
                        categoryRepository.save(new MarketingLeadCategory(UUID.randomUUID(), tenant, "Simulators", "#7C3AED", "Training & tactical simulation systems"));
                        categoryRepository.save(new MarketingLeadCategory(UUID.randomUUID(), tenant, "Drones", "#0D9488", "Autonomous UAVs & surveillance drones"));
                    }
                }
            }
        }
        if (channelRepository.findAllByTenantIdOrderByCreatedAtAsc(tenant).isEmpty()) {
            synchronized (("chan-" + tenant).intern()) {
                if (channelRepository.findAllByTenantIdOrderByCreatedAtAsc(tenant).isEmpty()) {
                    if (k12) {
                        channelRepository.save(new MarketingLeadChannel(UUID.randomUUID(), tenant, "O2i K12 AR/VR Client Scraper", "#2563EB", "Automated school, principal & EdTech lead finder"));
                        channelRepository.save(new MarketingLeadChannel(UUID.randomUUID(), tenant, "LinkedIn School Outreach", "#0A66C2", "School principals, STEM heads & directors on LinkedIn"));
                        channelRepository.save(new MarketingLeadChannel(UUID.randomUUID(), tenant, "EdTech Tenders & RFPs", "#059669", "School board RFPs, grants & innovation lab tenders"));
                    } else {
                        channelRepository.save(new MarketingLeadChannel(UUID.randomUUID(), tenant, "Medical", "#DC2626", "Hospitals, clinics & healthcare references"));
                        channelRepository.save(new MarketingLeadChannel(UUID.randomUUID(), tenant, "Affiliate Marketing (References)", "#D97706", "Partner, dealer & affiliate referrals"));
                        channelRepository.save(new MarketingLeadChannel(UUID.randomUUID(), tenant, "Online Marketing", "#059669", "Website, SEO, LinkedIn & paid digital campaigns"));
                    }
                }
            }
        }
    }

    // ── CATEGORIES ───────────────────────────────────────────────────────────

    @GetMapping("/categories")
    public List<Map<String, Object>> listCategories(JwtAuthenticationToken auth) {
        UUID tenant = tenantId(auth);
        ensureDefaultTaxonomy(tenant);
        return categoryRepository.findAllByTenantIdOrderByCreatedAtAsc(tenant).stream()
                .map(c -> toTaxDto(c.getId(), c.getName(), c.getColor(), c.getDescription()))
                .toList();
    }

    @PostMapping("/categories")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> createCategory(@RequestBody TaxonomyRequest req, JwtAuthenticationToken auth) {
        UUID tenant = tenantId(auth);
        String name = req != null && req.name() != null ? req.name().trim() : "";
        if (name.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Category name is required");
        }
        if (categoryRepository.existsByTenantIdAndNameIgnoreCase(tenant, name)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Category \"" + name + "\" already exists");
        }
        MarketingLeadCategory saved = categoryRepository.save(new MarketingLeadCategory(
                UUID.randomUUID(), tenant, name, req.color(), req.description()
        ));
        return toTaxDto(saved.getId(), saved.getName(), saved.getColor(), saved.getDescription());
    }

    @DeleteMapping("/categories/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteCategory(@PathVariable UUID id, JwtAuthenticationToken auth) {
        UUID tenant = tenantId(auth);
        categoryRepository.findByIdAndTenantId(id, tenant).ifPresent(categoryRepository::delete);
    }

    // ── REFERENCE CHANNELS ───────────────────────────────────────────────────

    @GetMapping("/channels")
    public List<Map<String, Object>> listChannels(JwtAuthenticationToken auth) {
        UUID tenant = tenantId(auth);
        ensureDefaultTaxonomy(tenant);
        return channelRepository.findAllByTenantIdOrderByCreatedAtAsc(tenant).stream()
                .map(c -> toTaxDto(c.getId(), c.getName(), c.getColor(), c.getDescription()))
                .toList();
    }

    @PostMapping("/channels")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> createChannel(@RequestBody TaxonomyRequest req, JwtAuthenticationToken auth) {
        UUID tenant = tenantId(auth);
        String name = req != null && req.name() != null ? req.name().trim() : "";
        if (name.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Reference channel name is required");
        }
        if (channelRepository.existsByTenantIdAndNameIgnoreCase(tenant, name)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Reference channel \"" + name + "\" already exists");
        }
        MarketingLeadChannel saved = channelRepository.save(new MarketingLeadChannel(
                UUID.randomUUID(), tenant, name, req.color(), req.description()
        ));
        return toTaxDto(saved.getId(), saved.getName(), saved.getColor(), saved.getDescription());
    }

    @DeleteMapping("/channels/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteChannel(@PathVariable UUID id, JwtAuthenticationToken auth) {
        UUID tenant = tenantId(auth);
        channelRepository.findByIdAndTenantId(id, tenant).ifPresent(channelRepository::delete);
    }

    // ── LEADS CRUD ───────────────────────────────────────────────────────────

    @GetMapping
    public List<Map<String, Object>> listLeads(JwtAuthenticationToken auth) {
        UUID tenant = tenantId(auth);
        ensureDefaultTaxonomy(tenant);
        boolean k12 = TorontoLeadScraperService.isK12Tenant(tenant);
        Map<UUID, List<MarketingLeadInteraction>> interactionsByLead = interactionRepository
                .findAllByTenantIdOrderByCreatedAtDesc(tenant).stream()
                .collect(Collectors.groupingBy(MarketingLeadInteraction::getLeadId));

        return leadRepository.findAllByTenantIdOrderByUpdatedAtDesc(tenant).stream()
                .filter(lead -> !k12 || !isLegacyHomeLead(lead))
                .map(lead -> toLeadDto(lead, interactionsByLead.getOrDefault(lead.getId(), List.of())))
                .toList();
    }

    private static boolean isLegacyHomeLead(MarketingLead l) {
        String cat = (l.getCategoryName() != null ? l.getCategoryName() : "").toLowerCase(Locale.ROOT);
        String desig = (l.getDesignation() != null ? l.getDesignation() : "").toUpperCase(Locale.ROOT);
        String intr = (l.getInterest() != null ? l.getInterest() : "").toUpperCase(Locale.ROOT);
        String chan = (l.getReferenceChannelName() != null ? l.getReferenceChannelName() : "").toLowerCase(Locale.ROOT);
        String notes = (l.getNotes() != null ? l.getNotes() : "").toLowerCase(Locale.ROOT);
        String name = (l.getName() != null ? l.getName() : "").toLowerCase(Locale.ROOT);
        return cat.startsWith("toronto") || cat.contains("bhk") || cat.contains("real estate")
                || desig.contains("BUY") || desig.contains("RENT") || desig.contains("SEEKER")
                || intr.contains("BHK") || intr.contains("STUDIO") || intr.contains("BUY") || intr.contains("RENT")
                || chan.contains("torontorenting") || chan.contains("torontorealestate") || chan.contains("toronto housing")
                || name.contains("home seeker")
                || notes.contains("for rent") || notes.contains("1 bedroom") || notes.contains("2 bedroom")
                || notes.contains("3 bedroom") || notes.contains("re/max");
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> createLead(@RequestBody LeadRequest req, JwtAuthenticationToken auth) {
        UUID tenant = tenantId(auth);
        if (req == null || req.name() == null || req.name().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Lead name is required");
        }
        MarketingLead lead = new MarketingLead(UUID.randomUUID(), tenant, req.name());
        applyLeadRequest(lead, req, tenant);
        MarketingLead saved = leadRepository.save(lead);
        return toLeadDto(saved, List.of());
    }

    @PutMapping("/{id}")
    public Map<String, Object> updateLead(@PathVariable UUID id, @RequestBody LeadRequest req, JwtAuthenticationToken auth) {
        UUID tenant = tenantId(auth);
        MarketingLead lead = leadRepository.findByIdAndTenantId(id, tenant)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Lead not found"));
        if (req != null) {
            applyLeadRequest(lead, req, tenant);
            lead.touch();
        }
        MarketingLead saved = leadRepository.save(lead);
        List<MarketingLeadInteraction> ints = interactionRepository.findAllByTenantIdAndLeadIdOrderByCreatedAtDesc(tenant, id);
        return toLeadDto(saved, ints);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void deleteLead(@PathVariable UUID id, JwtAuthenticationToken auth) {
        UUID tenant = tenantId(auth);
        MarketingLead lead = leadRepository.findByIdAndTenantId(id, tenant)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Lead not found"));
        interactionRepository.deleteAllByTenantIdAndLeadId(tenant, id);
        leadRepository.delete(lead);
    }

    @PostMapping("/{id}/interactions")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> addInteraction(@PathVariable UUID id, @RequestBody InteractionRequest req, JwtAuthenticationToken auth) {
        UUID tenant = tenantId(auth);
        MarketingLead lead = leadRepository.findByIdAndTenantId(id, tenant)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Lead not found"));
        if (req == null || req.note() == null || req.note().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Interaction note is required");
        }
        String actor = auth.getToken().getClaimAsString("email");
        MarketingLeadInteraction saved = interactionRepository.save(new MarketingLeadInteraction(
                UUID.randomUUID(), tenant, id, req.type(), req.note(), actor != null ? actor : "Team"
        ));
        lead.touch();
        leadRepository.save(lead);

        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("id", saved.getId().toString());
        dto.put("type", saved.getInteractionType());
        dto.put("note", saved.getNote());
        dto.put("by", saved.getLoggedBy());
        dto.put("date", saved.getCreatedAt().toString().substring(0, 10));
        return dto;
    }

    private void applyLeadRequest(MarketingLead lead, LeadRequest req, UUID tenant) {
        if (req.name() != null && !req.name().isBlank()) lead.setName(req.name());
        if (req.company() != null) lead.setCompany(req.company());
        if (req.designation() != null) lead.setDesignation(req.designation());
        if (req.email() != null) lead.setEmail(req.email());
        if (req.phone() != null) lead.setPhone(req.phone());
        if (req.linkedinUrl() != null) lead.setLinkedinUrl(req.linkedinUrl());
        if (req.interest() != null) lead.setInterest(req.interest());
        if (req.referrerName() != null) lead.setReferrerName(req.referrerName());
        if (req.status() != null && !req.status().isBlank()) lead.setStatus(req.status());
        if (req.pipeline() != null && !req.pipeline().isBlank()) lead.setPipeline(req.pipeline());
        if (req.score() != null) lead.setScore(req.score());
        if (req.value() != null) lead.setDealValue(req.value());
        if (req.assignedTo() != null) lead.setAssignedTo(req.assignedTo());
        if (req.notes() != null) lead.setNotes(req.notes());
        if (req.nextFollowUp() != null) {
            if (req.nextFollowUp().isBlank()) {
                lead.setNextFollowUp(null);
            } else {
                try {
                    lead.setNextFollowUp(LocalDate.parse(req.nextFollowUp().trim()));
                } catch (Exception ignored) {}
            }
        }
        if (req.categoryId() != null) {
            if (req.categoryId().isBlank()) {
                lead.setCategory(null, req.categoryName());
            } else {
                try {
                    UUID catUuid = UUID.fromString(req.categoryId().trim());
                    String resolvedName = categoryRepository.findByIdAndTenantId(catUuid, tenant)
                            .map(MarketingLeadCategory::getName)
                            .orElse(req.categoryName());
                    lead.setCategory(catUuid, resolvedName);
                } catch (IllegalArgumentException ignored) {}
            }
        } else if (req.categoryName() != null) {
            lead.setCategory(lead.getCategoryId(), req.categoryName());
        }

        if (req.referenceChannelId() != null) {
            if (req.referenceChannelId().isBlank()) {
                lead.setReferenceChannel(null, req.referenceChannelName());
            } else {
                try {
                    UUID chanUuid = UUID.fromString(req.referenceChannelId().trim());
                    String resolvedName = channelRepository.findByIdAndTenantId(chanUuid, tenant)
                            .map(MarketingLeadChannel::getName)
                            .orElse(req.referenceChannelName());
                    lead.setReferenceChannel(chanUuid, resolvedName);
                } catch (IllegalArgumentException ignored) {}
            }
        } else if (req.referenceChannelName() != null) {
            lead.setReferenceChannel(lead.getReferenceChannelId(), req.referenceChannelName());
        }
    }

    private Map<String, Object> toTaxDto(UUID id, String name, String color, String description) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", id.toString());
        m.put("name", name);
        m.put("color", color);
        m.put("description", description != null ? description : "");
        return m;
    }

    private Map<String, Object> toLeadDto(MarketingLead l, List<MarketingLeadInteraction> interactions) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", l.getId().toString());
        m.put("name", l.getName());
        m.put("company", l.getCompany() != null ? l.getCompany() : "");
        m.put("designation", l.getDesignation() != null ? l.getDesignation() : "");
        m.put("email", l.getEmail() != null ? l.getEmail() : "");
        m.put("phone", l.getPhone() != null ? l.getPhone() : "");
        m.put("linkedinUrl", l.getLinkedinUrl() != null ? l.getLinkedinUrl() : "");
        m.put("categoryId", l.getCategoryId() != null ? l.getCategoryId().toString() : "");
        m.put("categoryName", l.getCategoryName() != null ? l.getCategoryName() : "");
        m.put("interest", l.getInterest() != null ? l.getInterest() : "");
        m.put("referenceChannelId", l.getReferenceChannelId() != null ? l.getReferenceChannelId().toString() : "");
        m.put("referenceChannelName", l.getReferenceChannelName() != null ? l.getReferenceChannelName() : "");
        m.put("referrerName", l.getReferrerName() != null ? l.getReferrerName() : "");
        m.put("status", l.getStatus());
        m.put("pipeline", l.getPipeline());
        m.put("score", l.getScore());
        m.put("value", l.getDealValue() != null ? l.getDealValue() : "");
        m.put("nextFollowUp", l.getNextFollowUp() != null ? l.getNextFollowUp().toString() : "");
        m.put("assignedTo", l.getAssignedTo() != null ? l.getAssignedTo() : "");
        m.put("notes", l.getNotes() != null ? l.getNotes() : "");
        m.put("notificationDue", l.getNextFollowUp() != null && !l.getNextFollowUp().isAfter(LocalDate.now())
                && !"WON".equals(l.getPipeline()) && !"LOST".equals(l.getPipeline()));
        m.put("updatedAt", l.getUpdatedAt() != null ? l.getUpdatedAt().toString() : "");
        m.put("interactions", interactions.stream().map(i -> Map.of(
                "id", i.getId().toString(),
                "type", i.getInteractionType(),
                "note", i.getNote(),
                "by", i.getLoggedBy() != null ? i.getLoggedBy() : "Team",
                "date", i.getCreatedAt() != null ? i.getCreatedAt().toString().substring(0, 10) : ""
        )).toList());
        return m;
    }

    @PostMapping("/import-csv")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> importLeadsCsv(
            @RequestParam("file") MultipartFile file,
            @RequestParam(required = false) String defaultCategoryId,
            @RequestParam(required = false) String defaultReferenceChannelId,
            @RequestParam(required = false) String defaultStatus,
            @RequestParam(required = false) String defaultPipeline,
            @RequestParam(required = false) String defaultAssignedTo,
            JwtAuthenticationToken auth) {

        UUID tenant = tenantId(auth);
        ensureDefaultTaxonomy(tenant);

        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please upload a non-empty CSV file");
        }
        if (file.getSize() > 5L * 1024 * 1024) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "CSV file exceeds 5 MiB limit");
        }

        String rawText;
        try {
            rawText = new String(file.getBytes(), StandardCharsets.UTF_8);
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Could not read CSV file");
        }
        if (rawText.startsWith("\uFEFF")) {
            rawText = rawText.substring(1);
        }
        rawText = rawText.stripLeading();
        if (rawText.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "CSV file is empty");
        }

        // Auto-detect delimiter from header line (tab, semicolon, or comma)
        String firstLine = rawText.lines().findFirst().orElse("");
        char delimiter = ',';
        if (firstLine.contains("\t")) delimiter = '\t';
        else if (firstLine.contains(";") && !firstLine.contains(",")) delimiter = ';';

        Map<String, MarketingLeadCategory> categoriesByKey = new HashMap<>();
        categoryRepository.findAllByTenantIdOrderByCreatedAtAsc(tenant)
                .forEach(c -> categoriesByKey.put(c.getName().toLowerCase(Locale.ROOT), c));

        Map<String, MarketingLeadChannel> channelsByKey = new HashMap<>();
        channelRepository.findAllByTenantIdOrderByCreatedAtAsc(tenant)
                .forEach(c -> channelsByKey.put(c.getName().toLowerCase(Locale.ROOT), c));

        MarketingLeadCategory selectedCategory = resolveCategoryById(defaultCategoryId, tenant);
        MarketingLeadChannel selectedChannel = resolveChannelById(defaultReferenceChannelId, tenant);

        String fallbackStatus = normalizeStatus(defaultStatus, "WARM");
        String fallbackPipeline = normalizePipeline(defaultPipeline, "INITIAL_CONTACT");
        String fallbackOwner = defaultAssignedTo != null ? defaultAssignedTo.trim() : "";

        List<MarketingLead> createdLeads = new ArrayList<>();
        int skipped = 0;

        CSVFormat format = CSVFormat.DEFAULT.builder()
                .setDelimiter(delimiter)
                .setHeader()
                .setSkipHeaderRecord(true)
                .setAllowMissingColumnNames(true)
                .setDuplicateHeaderMode(DuplicateHeaderMode.ALLOW_ALL)
                .setIgnoreHeaderCase(true)
                .setIgnoreEmptyLines(true)
                .setTrim(true)
                .setIgnoreSurroundingSpaces(true)
                .build();

        try (CSVParser parser = format.parse(new StringReader(rawText))) {
            Map<String, Integer> headerIndex = new HashMap<>();
            for (Map.Entry<String, Integer> entry : parser.getHeaderMap().entrySet()) {
                headerIndex.put(normalizeHeader(entry.getKey()), entry.getValue());
            }

            for (CSVRecord rec : parser) {
                if (createdLeads.size() >= 2000) break;

                String name = pickCol(rec, headerIndex, "name", "leadname", "fullname", "contactname", "person", "clientname");
                String company = pickCol(rec, headerIndex, "company", "organization", "org", "organisation", "hospital", "institution", "business", "account");
                String email = pickCol(rec, headerIndex, "email", "emailaddress", "mail", "contactemail");
                String phone = pickCol(rec, headerIndex, "phone", "mobile", "phonenumber", "contactno", "telephone", "whatsapp");
                String linkedinUrl = pickCol(rec, headerIndex, "linkedin", "linkedinurl", "linkedinprofile", "profileurl", "socialurl");
                String designation = pickCol(rec, headerIndex, "designation", "role", "title", "jobtitle", "position");

                if (name.isBlank()) {
                    if (!company.isBlank()) name = company;
                    else if (!email.isBlank() && email.contains("@")) name = email.substring(0, email.indexOf('@'));
                    else if (!phone.isBlank()) name = "Lead " + phone;
                    else {
                        skipped++;
                        continue;
                    }
                }

                // Assign all imported leads to the user-selected Category (no auto-creation)
                MarketingLeadCategory resolvedCat = selectedCategory;

                // Map CSV "Interest" (or legacy "Category"/"Product" column) into the Lead's Interest field
                String interest = pickCol(rec, headerIndex, "interest", "interests", "productinterest", "category", "productcategory", "solutioncategory", "product", "vertical", "segment");

                // Use user-selected Reference Channel if provided; otherwise match existing channels only
                MarketingLeadChannel resolvedChan = selectedChannel;
                if (resolvedChan == null) {
                    String chanRaw = pickCol(rec, headerIndex, "referencechannel", "channel", "reference", "source", "leadsource", "marketingchannel");
                    if (!chanRaw.isBlank()) {
                        resolvedChan = channelsByKey.get(chanRaw.toLowerCase(Locale.ROOT));
                    }
                }

                String referrer = pickCol(rec, headerIndex, "referrer", "referrername", "referredby", "affiliate", "partner", "referencedetails");
                String statusRaw = pickCol(rec, headerIndex, "status", "priority", "leadstatus");
                String pipelineRaw = pickCol(rec, headerIndex, "pipeline", "stage", "pipelinestage", "dealstage");
                String valueRaw = pickCol(rec, headerIndex, "value", "dealvalue", "budget", "amount", "estvalue");
                String followUpRaw = pickCol(rec, headerIndex, "followup", "followupdate", "nextfollowup", "callbackdate");
                String assignedRaw = pickCol(rec, headerIndex, "assignedto", "owner", "salesperson", "assignee");
                String notesRaw = pickCol(rec, headerIndex, "notes", "note", "remarks", "requirement", "requirements", "comments");
                String scoreRaw = pickCol(rec, headerIndex, "score", "leadscore");

                MarketingLead lead = new MarketingLead(UUID.randomUUID(), tenant, name);
                lead.setCompany(company);
                lead.setDesignation(designation);
                lead.setEmail(email);
                lead.setPhone(phone);
                lead.setLinkedinUrl(linkedinUrl);
                if (resolvedCat != null) lead.setCategory(resolvedCat.getId(), resolvedCat.getName());
                lead.setInterest(interest);
                if (resolvedChan != null) lead.setReferenceChannel(resolvedChan.getId(), resolvedChan.getName());
                lead.setReferrerName(referrer);
                lead.setStatus(normalizeStatus(statusRaw, fallbackStatus));
                lead.setPipeline(normalizePipeline(pipelineRaw, fallbackPipeline));
                lead.setDealValue(valueRaw);
                lead.setAssignedTo(!assignedRaw.isBlank() ? assignedRaw : fallbackOwner);
                lead.setNotes(notesRaw);
                if (!scoreRaw.isBlank()) {
                    try { lead.setScore(Integer.parseInt(scoreRaw.replaceAll("[^0-9]", ""))); } catch (Exception ignored) {}
                }
                if (!followUpRaw.isBlank()) {
                    try { lead.setNextFollowUp(LocalDate.parse(followUpRaw.trim())); } catch (Exception ignored) {}
                }

                createdLeads.add(leadRepository.save(lead));
            }
        } catch (ResponseStatusException e) {
            throw e;
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Could not parse CSV: " + e.getMessage());
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("importedCount", createdLeads.size());
        result.put("skippedCount", skipped);
        result.put("leads", createdLeads.stream().map(l -> toLeadDto(l, List.of())).toList());
        return result;
    }

    private MarketingLeadCategory resolveCategoryById(String id, UUID tenant) {
        if (id == null || id.isBlank()) return null;
        try {
            return categoryRepository.findByIdAndTenantId(UUID.fromString(id.trim()), tenant).orElse(null);
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private MarketingLeadChannel resolveChannelById(String id, UUID tenant) {
        if (id == null || id.isBlank()) return null;
        try {
            return channelRepository.findByIdAndTenantId(UUID.fromString(id.trim()), tenant).orElse(null);
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private static String normalizeHeader(String h) {
        if (h == null) return "";
        return h.replaceAll("[^a-zA-Z0-9]", "").toLowerCase(Locale.ROOT);
    }

    private static String pickCol(CSVRecord rec, Map<String, Integer> headerIndex, String... aliases) {
        for (String alias : aliases) {
            Integer idx = headerIndex.get(alias);
            if (idx != null && idx < rec.size()) {
                String v = rec.get(idx);
                if (v != null && !v.isBlank()) return v.trim();
            }
        }
        return "";
    }

    private static String normalizeStatus(String raw, String fallback) {
        if (raw == null || raw.isBlank()) return fallback;
        String u = raw.trim().toUpperCase(Locale.ROOT);
        if (u.contains("HOT") || u.contains("HIGH")) return "HOT";
        if (u.contains("COLD") || u.contains("LOW")) return "COLD";
        if (u.contains("WARM") || u.contains("MED")) return "WARM";
        return fallback;
    }

    private static String normalizePipeline(String raw, String fallback) {
        if (raw == null || raw.isBlank()) return fallback;
        String u = raw.trim().toUpperCase(Locale.ROOT).replace(' ', '_');
        return switch (u) {
            case "INITIAL_CONTACT", "QUALIFICATION", "DEMO_SCHEDULED", "PROPOSAL_SENT", "NEGOTIATION", "WON", "LOST" -> u;
            default -> {
                if (u.contains("WON")) yield "WON";
                if (u.contains("LOST")) yield "LOST";
                if (u.contains("NEGOT")) yield "NEGOTIATION";
                if (u.contains("PROPOSAL")) yield "PROPOSAL_SENT";
                if (u.contains("DEMO")) yield "DEMO_SCHEDULED";
                if (u.contains("QUAL")) yield "QUALIFICATION";
                yield fallback;
            }
        };
    }

    private UUID tenantId(JwtAuthenticationToken auth) {
        try {
            return UUID.fromString(auth.getToken().getClaimAsString("tenant_id"));
        } catch (RuntimeException e) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Token has no valid tenant_id claim");
        }
    }
}
