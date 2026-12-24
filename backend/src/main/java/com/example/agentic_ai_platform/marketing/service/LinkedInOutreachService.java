package com.example.agentic_ai_platform.marketing.service;

import com.example.agentic_ai_platform.marketing.entity.MarketingLead;
import com.example.agentic_ai_platform.marketing.entity.MarketingLeadCategory;
import com.example.agentic_ai_platform.marketing.entity.MarketingLeadInteraction;
import com.example.agentic_ai_platform.marketing.entity.MarketingLinkedInAccount;
import com.example.agentic_ai_platform.marketing.entity.MarketingLinkedInCampaign;
import com.example.agentic_ai_platform.marketing.entity.MarketingLinkedInMessage;
import com.example.agentic_ai_platform.marketing.repository.MarketingLeadCategoryRepository;
import com.example.agentic_ai_platform.marketing.repository.MarketingLeadInteractionRepository;
import com.example.agentic_ai_platform.marketing.repository.MarketingLeadRepository;
import com.example.agentic_ai_platform.marketing.repository.MarketingLinkedInAccountRepository;
import com.example.agentic_ai_platform.marketing.repository.MarketingLinkedInCampaignRepository;
import com.example.agentic_ai_platform.marketing.repository.MarketingLinkedInMessageRepository;
import com.example.agentic_ai_platform.marketing.serviceimpl.GroqContentGenerator;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

@Service
public class LinkedInOutreachService {
    private static final Logger log = LoggerFactory.getLogger(LinkedInOutreachService.class);
    private static final Pattern LINKEDIN_SLUG_PATTERN = Pattern.compile("linkedin\\.com/in/([^/?#]+)", Pattern.CASE_INSENSITIVE);

    private final MarketingLinkedInAccountRepository accountRepository;
    private final MarketingLinkedInCampaignRepository campaignRepository;
    private final MarketingLinkedInMessageRepository messageRepository;
    private final MarketingLeadRepository leadRepository;
    private final MarketingLeadCategoryRepository categoryRepository;
    private final MarketingLeadInteractionRepository interactionRepository;
    private final GroqContentGenerator groqContentGenerator;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;

    private final String unipileDsn;
    private final String unipileApiKey;
    private final String unipileWebhookSecret;

    public LinkedInOutreachService(
            MarketingLinkedInAccountRepository accountRepository,
            MarketingLinkedInCampaignRepository campaignRepository,
            MarketingLinkedInMessageRepository messageRepository,
            MarketingLeadRepository leadRepository,
            MarketingLeadCategoryRepository categoryRepository,
            MarketingLeadInteractionRepository interactionRepository,
            GroqContentGenerator groqContentGenerator,
            ObjectMapper objectMapper,
            @Value("${unipile.dsn:}") String unipileDsn,
            @Value("${unipile.api-key:}") String unipileApiKey,
            @Value("${unipile.webhook-secret:}") String unipileWebhookSecret) {
        this.accountRepository = accountRepository;
        this.campaignRepository = campaignRepository;
        this.messageRepository = messageRepository;
        this.leadRepository = leadRepository;
        this.categoryRepository = categoryRepository;
        this.interactionRepository = interactionRepository;
        this.groqContentGenerator = groqContentGenerator;
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(15)).build();
        this.unipileDsn = firstNonBlank(unipileDsn, System.getenv("UNIPILE_DSN"));
        this.unipileApiKey = firstNonBlank(unipileApiKey, System.getenv("UNIPILE_API_KEY"));
        this.unipileWebhookSecret = firstNonBlank(unipileWebhookSecret, System.getenv("UNIPILE_WEBHOOK_SECRET"));
    }

    public boolean isUnipileConfigured() {
        return unipileDsn != null && !unipileDsn.isBlank()
                && unipileApiKey != null && !unipileApiKey.isBlank();
    }

    public Map<String, Object> getIntegrationStatus(UUID tenant) {
        List<MarketingLinkedInAccount> accounts = ensureDefaultAccount(tenant);
        accounts.forEach(a -> {
            a.resetCounterIfNewDay();
            accountRepository.save(a);
        });
        boolean autoReady = isUnipileConfigured() && accounts.stream()
                .anyMatch(a -> "UNIPILE_AUTO".equals(a.getMode()) && a.getExternalAccountId() != null && !a.getExternalAccountId().isBlank());

        Map<String, Object> m = new LinkedHashMap<>();
        m.put("unipileConfigured", isUnipileConfigured());
        m.put("autoSendReady", autoReady);
        m.put("activeMode", autoReady ? "HYBRID_AUTO_AND_ASSISTED" : "ASSISTED");
        m.put("assistedAvailable", true);
        m.put("accountsCount", accounts.size());
        return m;
    }

    public List<MarketingLinkedInAccount> ensureDefaultAccount(UUID tenant) {
        List<MarketingLinkedInAccount> existing = accountRepository.findAllByTenantIdOrderByCreatedAtAsc(tenant);
        if (existing.isEmpty()) {
            synchronized (("li-acc-" + tenant).intern()) {
                existing = accountRepository.findAllByTenantIdOrderByCreatedAtAsc(tenant);
                if (existing.isEmpty()) {
                    MarketingLinkedInAccount def = new MarketingLinkedInAccount(
                            UUID.randomUUID(), tenant, "Primary Sales LinkedIn"
                    );
                    def.setMode("ASSISTED");
                    def.setDailyDmLimit(25);
                    def.setDailyConnectLimit(15);
                    existing = List.of(accountRepository.save(def));
                }
            }
        }
        return existing;
    }

    public List<Map<String, Object>> listAccounts(UUID tenant) {
        return ensureDefaultAccount(tenant).stream().map(a -> {
            a.resetCounterIfNewDay();
            accountRepository.save(a);
            return toAccountDto(a);
        }).toList();
    }

    public Map<String, Object> saveAccount(
            UUID tenant,
            String id,
            String accountName,
            String profileUrl,
            String mode,
            String externalAccountId,
            Integer dailyDmLimit,
            Integer dailyConnectLimit,
            String status) {
        MarketingLinkedInAccount acc = null;
        if (id != null && !id.isBlank()) {
            try {
                acc = accountRepository.findByIdAndTenantId(UUID.fromString(id.trim()), tenant).orElse(null);
            } catch (IllegalArgumentException ignored) {}
        }
        if (acc == null) {
            acc = new MarketingLinkedInAccount(UUID.randomUUID(), tenant,
                    accountName != null && !accountName.isBlank() ? accountName : "LinkedIn Sender");
        } else if (accountName != null && !accountName.isBlank()) {
            acc.setAccountName(accountName);
        }
        if (profileUrl != null) acc.setProfileUrl(profileUrl);
        if (mode != null && !mode.isBlank()) acc.setMode(mode);
        if (externalAccountId != null) acc.setExternalAccountId(externalAccountId);
        if (dailyDmLimit != null) acc.setDailyDmLimit(dailyDmLimit);
        if (dailyConnectLimit != null) acc.setDailyConnectLimit(dailyConnectLimit);
        if (status != null && !status.isBlank()) acc.setStatus(status);
        acc.resetCounterIfNewDay();
        acc.touch();
        return toAccountDto(accountRepository.save(acc));
    }

    public void deleteAccount(UUID tenant, UUID id) {
        accountRepository.findByIdAndTenantId(id, tenant).ifPresent(accountRepository::delete);
    }

    public Map<String, Object> createHostedAuthLink(UUID tenant, String successRedirectUrl) {
        if (!isUnipileConfigured()) {
            return Map.of(
                    "configured", false,
                    "mode", "ASSISTED",
                    "message", "Unipile Cloud API keys (UNIPILE_DSN & UNIPILE_API_KEY) are not configured on the server yet. Assisted 1-Click LinkedIn DM mode is active and ready to use right now."
            );
        }
        try {
            ObjectNode body = objectMapper.createObjectNode();
            body.put("type", "create");
            ArrayNode providers = body.putArray("providers");
            providers.add("LINKEDIN");
            body.put("api_url", normalizeBaseUrl(unipileDsn));
            body.put("name", tenant.toString());
            if (successRedirectUrl != null && !successRedirectUrl.isBlank()) {
                body.put("success_redirect_url", successRedirectUrl.trim());
            }

            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(normalizeBaseUrl(unipileDsn) + "/api/v1/hosted/accounts/link"))
                    .timeout(Duration.ofSeconds(20))
                    .header("X-API-KEY", unipileApiKey)
                    .header("Content-Type", "application/json")
                    .header("Accept", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body)))
                    .build();

            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Unipile auth link failed (" + resp.statusCode() + "): " + resp.body());
            }
            JsonNode json = objectMapper.readTree(resp.body());
            return Map.of(
                    "configured", true,
                    "url", json.path("url").asText(""),
                    "raw", json
            );
        } catch (ResponseStatusException e) {
            throw e;
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Could not request Unipile hosted auth link: " + e.getMessage());
        }
    }

    public List<Map<String, Object>> listCampaigns(UUID tenant) {
        return campaignRepository.findAllByTenantIdOrderByUpdatedAtDesc(tenant).stream()
                .map(this::toCampaignDto)
                .toList();
    }

    public List<Map<String, Object>> listCampaignMessages(UUID tenant, UUID campaignId) {
        campaignRepository.findByIdAndTenantId(campaignId, tenant)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Campaign not found"));
        return messageRepository.findAllByTenantIdAndCampaignIdOrderByCreatedAtAsc(tenant, campaignId).stream()
                .map(this::toMessageDto)
                .toList();
    }

    @Transactional
    public Map<String, Object> createCampaign(
            UUID tenant,
            String name,
            String categoryId,
            List<String> leadIds,
            String accountId,
            String dispatchMode,
            String statusFilter,
            String valueProposition,
            String ctaText,
            boolean useAi) {
        if (name == null || name.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Campaign name is required");
        }

        List<MarketingLinkedInAccount> accounts = ensureDefaultAccount(tenant);
        MarketingLinkedInAccount selectedAccount = accounts.get(0);
        if (accountId != null && !accountId.isBlank()) {
            try {
                UUID accUuid = UUID.fromString(accountId.trim());
                selectedAccount = accountRepository.findByIdAndTenantId(accUuid, tenant).orElse(selectedAccount);
            } catch (IllegalArgumentException ignored) {}
        }

        UUID catUuid = null;
        String catName = "";
        if (categoryId != null && !categoryId.isBlank()) {
            try {
                catUuid = UUID.fromString(categoryId.trim());
                MarketingLeadCategory cat = categoryRepository.findByIdAndTenantId(catUuid, tenant).orElse(null);
                if (cat != null) catName = cat.getName();
            } catch (IllegalArgumentException ignored) {}
        }

        List<MarketingLead> allTenantLeads = leadRepository.findAllByTenantIdOrderByUpdatedAtDesc(tenant);
        List<MarketingLead> targets = new ArrayList<>();

        if (leadIds != null && !leadIds.isEmpty()) {
            for (String lid : leadIds) {
                if (lid == null || lid.isBlank()) continue;
                try {
                    UUID uuid = UUID.fromString(lid.trim());
                    allTenantLeads.stream().filter(l -> l.getId().equals(uuid)).findFirst().ifPresent(targets::add);
                } catch (IllegalArgumentException ignored) {}
            }
        } else {
            for (MarketingLead lead : allTenantLeads) {
                if (catUuid != null && !catUuid.equals(lead.getCategoryId())) continue;
                if (statusFilter != null && !statusFilter.isBlank() && !"ALL".equalsIgnoreCase(statusFilter)) {
                    if (!statusFilter.equalsIgnoreCase(lead.getStatus())) continue;
                }
                targets.add(lead);
            }
        }

        if (targets.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "No matching leads found for this campaign selection");
        }
        if (targets.size() > 100) {
            targets = targets.subList(0, 100);
        }

        MarketingLinkedInCampaign campaign = new MarketingLinkedInCampaign(UUID.randomUUID(), tenant, name);
        campaign.setCategory(catUuid, catName);
        campaign.setAccountId(selectedAccount.getId());
        String resolvedMode = (dispatchMode != null && !dispatchMode.isBlank()) ? dispatchMode.toUpperCase(Locale.ROOT) : selectedAccount.getMode();
        campaign.setDispatchMode(resolvedMode);
        campaign.setValueProposition(valueProposition);
        campaign.setCtaText(ctaText);
        campaign.setStatus("ACTIVE");
        campaign.setTotalItems(targets.size());
        campaign = campaignRepository.save(campaign);

        Map<UUID, GeneratedSequence> generatedByLeadId = useAi
                ? generateBatchSequences(targets, valueProposition, ctaText)
                : Map.of();

        List<MarketingLinkedInMessage> savedMsgs = new ArrayList<>();
        for (MarketingLead lead : targets) {
            GeneratedSequence seq = generatedByLeadId.getOrDefault(
                    lead.getId(),
                    buildFallbackSequence(lead, valueProposition, ctaText)
            );
            MarketingLinkedInMessage msg = new MarketingLinkedInMessage(
                    UUID.randomUUID(), tenant, campaign.getId(), lead.getId(), lead.getName()
            );
            msg.setCompany(lead.getCompany());
            msg.setDesignation(lead.getDesignation());
            msg.setInterest(lead.getInterest());
            msg.setLinkedinUrl(lead.getLinkedinUrl());
            msg.setConnectionNote(seq.connectionNote());
            msg.setDmMessage(seq.dmMessage());
            msg.setFollowUpMessage(seq.followUpMessage());
            msg.setActiveStep("DM_1");
            msg.setStatus("QUEUED");
            savedMsgs.add(messageRepository.save(msg));
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("campaign", toCampaignDto(campaign));
        out.put("messages", savedMsgs.stream().map(this::toMessageDto).toList());
        return out;
    }

    @Transactional
    public void deleteCampaign(UUID tenant, UUID campaignId) {
        MarketingLinkedInCampaign campaign = campaignRepository.findByIdAndTenantId(campaignId, tenant)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Campaign not found"));
        messageRepository.deleteAllByTenantIdAndCampaignId(tenant, campaignId);
        campaignRepository.delete(campaign);
    }

    public Map<String, Object> generateDraftForLead(UUID tenant, UUID leadId, String valueProposition, String ctaText) {
        MarketingLead lead = leadRepository.findByIdAndTenantId(leadId, tenant)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Lead not found"));
        GeneratedSequence seq = generateSingleSequence(lead, valueProposition, ctaText);
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("leadId", lead.getId().toString());
        m.put("leadName", lead.getName());
        m.put("linkedinUrl", lead.getLinkedinUrl() != null ? lead.getLinkedinUrl() : "");
        m.put("connectionNote", seq.connectionNote());
        m.put("dmMessage", seq.dmMessage());
        m.put("followUpMessage", seq.followUpMessage());
        return m;
    }

    public Map<String, Object> updateMessage(
            UUID tenant,
            UUID messageId,
            String linkedinUrl,
            String connectionNote,
            String dmMessage,
            String followUpMessage,
            String activeStep) {
        MarketingLinkedInMessage msg = messageRepository.findByIdAndTenantId(messageId, tenant)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Message not found"));
        if (linkedinUrl != null) {
            msg.setLinkedinUrl(linkedinUrl);
            if (msg.getLeadId() != null) {
                leadRepository.findByIdAndTenantId(msg.getLeadId(), tenant).ifPresent(lead -> {
                    lead.setLinkedinUrl(linkedinUrl);
                    lead.touch();
                    leadRepository.save(lead);
                });
            }
        }
        if (connectionNote != null) msg.setConnectionNote(connectionNote);
        if (dmMessage != null && !dmMessage.isBlank()) msg.setDmMessage(dmMessage);
        if (followUpMessage != null) msg.setFollowUpMessage(followUpMessage);
        if (activeStep != null && !activeStep.isBlank()) msg.setActiveStep(activeStep);
        msg.touch();
        return toMessageDto(messageRepository.save(msg));
    }

    @Transactional
    public Map<String, Object> markMessageSent(UUID tenant, UUID messageId, String step, String actor, boolean force) {
        MarketingLinkedInMessage msg = messageRepository.findByIdAndTenantId(messageId, tenant)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Message not found"));
        MarketingLinkedInCampaign campaign = campaignRepository.findByIdAndTenantId(msg.getCampaignId(), tenant)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Campaign not found"));

        MarketingLinkedInAccount account = resolveCampaignAccount(tenant, campaign);
        if (account != null) {
            account.resetCounterIfNewDay();
            if (!force && account.getSentToday() >= account.getDailyDmLimit()) {
                throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                        "Daily safety limit reached (" + account.getSentToday() + "/" + account.getDailyDmLimit() + " sent today). Increase limit in Account Settings or confirm override.");
            }
            account.setSentToday(account.getSentToday() + 1);
            account.touch();
            accountRepository.save(account);
        }

        String usedStep = (step != null && !step.isBlank()) ? step.toUpperCase(Locale.ROOT) : msg.getActiveStep();
        boolean wasAlreadySent = "SENT".equals(msg.getStatus()) || "REPLIED".equals(msg.getStatus());

        msg.setActiveStep(usedStep);
        msg.setStatus("SENT");
        msg.setErrorMessage("");
        msg.setSentAt(Instant.now());
        msg.touch();
        msg = messageRepository.save(msg);

        if (!wasAlreadySent) {
            campaign.setSentCount(campaign.getSentCount() + 1);
            if (campaign.getSentCount() >= campaign.getTotalItems()) {
                campaign.setStatus("COMPLETED");
            }
            campaign.touch();
            campaignRepository.save(campaign);
        }

        logLeadInteraction(tenant, msg.getLeadId(),
                "[LinkedIn " + usedStep + "] " + preview(stepBody(msg, usedStep), 260),
                actor != null && !actor.isBlank() ? actor : "Team");

        return toMessageDto(msg);
    }

    // ── CHROME EXTENSION AUTO-RUNNER & REPLY SYNC ────────────────────────────

    @Transactional
    public Map<String, Object> startAutoCampaign(UUID tenant, UUID campaignId) {
        MarketingLinkedInCampaign campaign = campaignRepository.findByIdAndTenantId(campaignId, tenant)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Campaign not found"));
        List<MarketingLinkedInMessage> allMsgs = messageRepository.findAllByTenantIdAndCampaignIdOrderByCreatedAtAsc(tenant, campaignId);
        long queuedCount = allMsgs.stream().filter(m -> "QUEUED".equals(m.getStatus())).count();
        if (queuedCount == 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "No QUEUED messages remaining in this campaign.");
        }
        campaign.setDispatchMode("CHROME_EXTENSION");
        campaign.setStatus("AUTO_RUNNING");
        campaign.touch();
        campaign = campaignRepository.save(campaign);

        MarketingLinkedInAccount account = resolveCampaignAccount(tenant, campaign);
        if (account != null) {
            account.resetCounterIfNewDay();
            accountRepository.save(account);
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("campaign", toCampaignDto(campaign));
        out.put("queuedCount", queuedCount);
        out.put("sentToday", account != null ? account.getSentToday() : 0);
        out.put("dailyDmLimit", account != null ? account.getDailyDmLimit() : 25);
        return out;
    }

    @Transactional
    public Map<String, Object> pauseAutoCampaign(UUID tenant, UUID campaignId) {
        MarketingLinkedInCampaign campaign = campaignRepository.findByIdAndTenantId(campaignId, tenant)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Campaign not found"));
        campaign.setStatus("PAUSED");
        campaign.touch();
        return toCampaignDto(campaignRepository.save(campaign));
    }

    @Transactional
    public Map<String, Object> retryFailedMessages(UUID tenant, UUID campaignId) {
        MarketingLinkedInCampaign campaign = campaignRepository.findByIdAndTenantId(campaignId, tenant)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Campaign not found"));
        List<MarketingLinkedInMessage> msgs = messageRepository.findAllByTenantIdAndCampaignIdOrderByCreatedAtAsc(tenant, campaignId);
        int retried = 0;
        for (MarketingLinkedInMessage m : msgs) {
            if ("FAILED".equals(m.getStatus())) {
                m.setStatus("QUEUED");
                m.setErrorMessage("");
                m.touch();
                messageRepository.save(m);
                retried++;
            }
        }
        if (retried > 0 && "COMPLETED".equals(campaign.getStatus())) {
            campaign.setStatus("ACTIVE");
            campaign.touch();
            campaignRepository.save(campaign);
        }
        return Map.of("retriedCount", retried);
    }

    @Transactional
    public Map<String, Object> requeueAllMessages(UUID tenant, UUID campaignId, String step) {
        MarketingLinkedInCampaign campaign = campaignRepository.findByIdAndTenantId(campaignId, tenant)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Campaign not found"));
        List<MarketingLinkedInMessage> msgs = messageRepository.findAllByTenantIdAndCampaignIdOrderByCreatedAtAsc(tenant, campaignId);
        String nextStep = (step != null && !step.isBlank()) ? step.trim().toUpperCase(Locale.ROOT) : "DM_1";
        int count = 0;
        for (MarketingLinkedInMessage m : msgs) {
            if (!"SKIPPED".equals(m.getStatus())) {
                m.setStatus("QUEUED");
                m.setActiveStep(nextStep);
                m.setErrorMessage("");
                m.touch();
                messageRepository.save(m);
                count++;
            }
        }
        campaign.setStatus("ACTIVE");
        campaign.touch();
        campaignRepository.save(campaign);
        return Map.of("requeuedCount", count, "step", nextStep);
    }

    public Map<String, Object> getNextExtensionJob(UUID tenant, String campaignIdRaw) {
        List<MarketingLinkedInCampaign> campaigns = campaignRepository.findAllByTenantIdOrderByUpdatedAtDesc(tenant);
        MarketingLinkedInCampaign targetCamp = null;
        if (campaignIdRaw != null && !campaignIdRaw.isBlank()) {
            try {
                UUID reqId = UUID.fromString(campaignIdRaw.trim());
                targetCamp = campaigns.stream()
                        .filter(c -> c.getId().equals(reqId) && "AUTO_RUNNING".equals(c.getStatus()))
                        .findFirst()
                        .orElse(null);
            } catch (IllegalArgumentException ignored) {}
        }
        if (targetCamp == null) {
            targetCamp = campaigns.stream()
                    .filter(c -> "AUTO_RUNNING".equals(c.getStatus()))
                    .findFirst()
                    .orElse(null);
        }
        if (targetCamp == null) {
            return Map.of("hasJob", false, "reason", "NO_ACTIVE_CAMPAIGN");
        }

        MarketingLinkedInAccount account = resolveCampaignAccount(tenant, targetCamp);
        if (account != null) {
            account.resetCounterIfNewDay();
            accountRepository.save(account);
            if (account.getSentToday() >= account.getDailyDmLimit()) {
                return Map.of(
                        "hasJob", false,
                        "reason", "DAILY_LIMIT_REACHED",
                        "sentToday", account.getSentToday(),
                        "dailyDmLimit", account.getDailyDmLimit()
                );
            }
        }

        List<MarketingLinkedInMessage> msgs = messageRepository.findAllByTenantIdAndCampaignIdOrderByCreatedAtAsc(tenant, targetCamp.getId());
        MarketingLinkedInMessage next = msgs.stream()
                .filter(m -> "QUEUED".equals(m.getStatus()))
                .findFirst()
                .orElse(null);
        if (next == null) {
            targetCamp.setStatus("COMPLETED");
            targetCamp.touch();
            campaignRepository.save(targetCamp);
            return Map.of("hasJob", false, "reason", "CAMPAIGN_COMPLETED", "campaignId", targetCamp.getId().toString());
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("hasJob", true);
        out.put("campaignId", targetCamp.getId().toString());
        out.put("campaignName", targetCamp.getName());
        out.put("messageId", next.getId().toString());
        out.put("leadName", next.getLeadName());
        out.put("company", next.getCompany() != null ? next.getCompany() : "");
        out.put("linkedinUrl", next.getLinkedinUrl() != null ? next.getLinkedinUrl() : "");
        out.put("activeStep", next.getActiveStep());
        out.put("connectionNote", next.getConnectionNote() != null ? next.getConnectionNote() : "");
        out.put("dmMessage", next.getDmMessage() != null ? next.getDmMessage() : "");
        out.put("followUpMessage", next.getFollowUpMessage() != null ? next.getFollowUpMessage() : "");
        out.put("minDelaySec", 45);
        out.put("maxDelaySec", 90);
        out.put("sentToday", account != null ? account.getSentToday() : 0);
        out.put("dailyDmLimit", account != null ? account.getDailyDmLimit() : 25);
        return out;
    }

    @Transactional
    public Map<String, Object> recordExtensionResult(
            UUID tenant,
            UUID messageId,
            boolean success,
            String step,
            String resolvedLinkedinUrl,
            String errorMessage,
            String actor) {
        MarketingLinkedInMessage msg = messageRepository.findByIdAndTenantId(messageId, tenant)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Message not found"));

        if (resolvedLinkedinUrl != null && !resolvedLinkedinUrl.isBlank()
                && (msg.getLinkedinUrl() == null || msg.getLinkedinUrl().isBlank())) {
            msg.setLinkedinUrl(resolvedLinkedinUrl);
            if (msg.getLeadId() != null) {
                leadRepository.findByIdAndTenantId(msg.getLeadId(), tenant).ifPresent(lead -> {
                    if (lead.getLinkedinUrl() == null || lead.getLinkedinUrl().isBlank()) {
                        lead.setLinkedinUrl(resolvedLinkedinUrl);
                        lead.touch();
                        leadRepository.save(lead);
                    }
                });
            }
        }

        Map<String, Object> result;
        if (success) {
            result = markMessageSent(tenant, messageId, step, actor != null ? actor : "LinkedIn Extension", true);
        } else {
            String fallbackErr = (errorMessage != null && !errorMessage.isBlank())
                    ? errorMessage
                    : "Extension could not complete send on LinkedIn (check profile permissions, login, or button state).";
            msg.setStatus("FAILED");
            msg.setErrorMessage(preview(fallbackErr, 450));
            msg.touch();
            result = toMessageDto(messageRepository.save(msg));
        }

        MarketingLinkedInCampaign campaign = campaignRepository.findByIdAndTenantId(msg.getCampaignId(), tenant).orElse(null);
        if (campaign != null && "AUTO_RUNNING".equals(campaign.getStatus())) {
            boolean anyQueuedLeft = messageRepository
                    .findAllByTenantIdAndCampaignIdOrderByCreatedAtAsc(tenant, campaign.getId())
                    .stream()
                    .anyMatch(m -> "QUEUED".equals(m.getStatus()));
            if (!anyQueuedLeft) {
                campaign.setStatus("COMPLETED");
                campaign.touch();
                campaignRepository.save(campaign);
            }
        }
        return result;
    }

    @Transactional
    public Map<String, Object> syncRepliesFromExtension(
            UUID tenant,
            List<Map<String, String>> inboundReplies,
            String actor) {
        if (inboundReplies == null || inboundReplies.isEmpty()) {
            return Map.of("ok", true, "syncedCount", 0, "checkedCount", 0);
        }
        List<MarketingLinkedInMessage> tenantMsgs = messageRepository.findAllByTenantIdOrderByUpdatedAtDesc(tenant);
        int synced = 0;

        for (Map<String, String> item : inboundReplies) {
            if (item == null) continue;
            String text = item.getOrDefault("text", "").trim();
            String senderName = item.getOrDefault("senderName", "").trim();
            String profileUrl = item.getOrDefault("profileUrl", "").trim();
            if (text.isBlank()) continue;

            String slug = extractLinkedInSlug(profileUrl);
            MarketingLinkedInMessage matched = null;

            if (!slug.isBlank()) {
                matched = tenantMsgs.stream()
                        .filter(m -> ("SENT".equals(m.getStatus()) || "REPLIED".equals(m.getStatus()))
                                && slug.equalsIgnoreCase(extractLinkedInSlug(m.getLinkedinUrl())))
                        .findFirst()
                        .orElse(null);
            }
            if (matched == null && !senderName.isBlank()) {
                matched = tenantMsgs.stream()
                        .filter(m -> ("SENT".equals(m.getStatus()) || "REPLIED".equals(m.getStatus()))
                                && senderName.equalsIgnoreCase(m.getLeadName() != null ? m.getLeadName().trim() : ""))
                        .findFirst()
                        .orElse(null);
            }

            if (matched != null) {
                String existingReply = matched.getReplyText() != null ? matched.getReplyText().trim() : "";
                if (!existingReply.equals(text)) {
                    applyReplyInternal(tenant, matched, text, actor != null ? actor : "LinkedIn Extension Sync");
                    synced++;
                }
            }
        }

        return Map.of("ok", true, "syncedCount", synced, "checkedCount", inboundReplies.size());
    }

    @Transactional
    public Map<String, Object> autoSendMessage(UUID tenant, UUID messageId, String step, String actor) {
        if (!isUnipileConfigured()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Unipile Cloud API is not configured yet (set UNIPILE_DSN and UNIPILE_API_KEY). Use Assisted 1-Click Send for instant free dispatch.");
        }
        MarketingLinkedInMessage msg = messageRepository.findByIdAndTenantId(messageId, tenant)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Message not found"));
        MarketingLinkedInCampaign campaign = campaignRepository.findByIdAndTenantId(msg.getCampaignId(), tenant)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Campaign not found"));

        MarketingLinkedInAccount account = resolveCampaignAccount(tenant, campaign);
        if (account == null || account.getExternalAccountId() == null || account.getExternalAccountId().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "No Unipile LinkedIn Account ID is linked yet. Connect your LinkedIn account in Settings or use Assisted 1-Click Send.");
        }
        account.resetCounterIfNewDay();
        if (account.getSentToday() >= account.getDailyDmLimit()) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                    "Daily LinkedIn safety cap reached (" + account.getSentToday() + "/" + account.getDailyDmLimit() + ").");
        }

        String usedStep = (step != null && !step.isBlank()) ? step.toUpperCase(Locale.ROOT) : msg.getActiveStep();
        String text = stepBody(msg, usedStep);
        if (text.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Message text cannot be empty");
        }

        try {
            String chatId = msg.getExternalChatId();
            if (chatId != null && !chatId.isBlank()) {
                sendUnipileChatMessage(chatId, text);
            } else {
                String slug = extractLinkedInSlug(msg.getLinkedinUrl());
                if (slug.isBlank()) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Lead needs a valid LinkedIn profile URL (linkedin.com/in/...) for Auto Send");
                }
                String providerId = lookupUnipileUserId(account.getExternalAccountId(), slug);
                chatId = startUnipileChat(account.getExternalAccountId(), providerId, text);
                msg.setExternalChatId(chatId);
            }

            boolean wasAlreadySent = "SENT".equals(msg.getStatus()) || "REPLIED".equals(msg.getStatus());
            msg.setActiveStep(usedStep);
            msg.setStatus("SENT");
            msg.setErrorMessage("");
            msg.setSentAt(Instant.now());
            msg.touch();
            msg = messageRepository.save(msg);

            account.setSentToday(account.getSentToday() + 1);
            account.touch();
            accountRepository.save(account);

            if (!wasAlreadySent) {
                campaign.setSentCount(campaign.getSentCount() + 1);
                campaign.touch();
                campaignRepository.save(campaign);
            }

            logLeadInteraction(tenant, msg.getLeadId(),
                    "[LinkedIn Auto " + usedStep + "] " + preview(text, 260),
                    actor != null && !actor.isBlank() ? actor : "LinkedIn Auto");

            return toMessageDto(msg);
        } catch (ResponseStatusException e) {
            msg.setStatus("FAILED");
            msg.setErrorMessage(preview(e.getReason(), 450));
            msg.touch();
            messageRepository.save(msg);
            throw e;
        } catch (Exception e) {
            msg.setStatus("FAILED");
            msg.setErrorMessage(preview(e.getMessage(), 450));
            msg.touch();
            messageRepository.save(msg);
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Unipile LinkedIn dispatch failed: " + e.getMessage());
        }
    }

    @Transactional
    public Map<String, Object> skipMessage(UUID tenant, UUID messageId) {
        MarketingLinkedInMessage msg = messageRepository.findByIdAndTenantId(messageId, tenant)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Message not found"));
        msg.setStatus("SKIPPED");
        msg.touch();
        return toMessageDto(messageRepository.save(msg));
    }

    @Transactional
    public Map<String, Object> recordReply(UUID tenant, UUID messageId, String replyText, String actor) {
        if (replyText == null || replyText.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Reply text is required");
        }
        MarketingLinkedInMessage msg = messageRepository.findByIdAndTenantId(messageId, tenant)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Message not found"));
        return applyReplyInternal(tenant, msg, replyText, actor);
    }

    @Transactional
    public Map<String, Object> handleUnipileWebhook(JsonNode payload, String secretHeader) {
        if (unipileWebhookSecret != null && !unipileWebhookSecret.isBlank()) {
            if (secretHeader == null || !unipileWebhookSecret.equals(secretHeader.trim())) {
                throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid webhook secret");
            }
        }
        if (payload == null) return Map.of("ok", false, "reason", "empty payload");
        String chatId = payload.path("chat_id").asText(payload.path("data").path("chat_id").asText(""));
        String text = payload.path("message").asText(payload.path("text").asText(payload.path("data").path("text").asText("")));
        if (chatId.isBlank() || text.isBlank()) {
            return Map.of("ok", true, "ignored", true);
        }
        MarketingLinkedInMessage msg = messageRepository.findFirstByExternalChatId(chatId).orElse(null);
        if (msg == null) {
            return Map.of("ok", true, "matched", false);
        }
        applyReplyInternal(msg.getTenantId(), msg, text, "LinkedIn Webhook");
        return Map.of("ok", true, "matched", true, "messageId", msg.getId().toString());
    }

    private Map<String, Object> applyReplyInternal(UUID tenant, MarketingLinkedInMessage msg, String replyText, String actor) {
        boolean alreadyReplied = "REPLIED".equals(msg.getStatus());
        String sentiment = classifyReplySentiment(replyText);

        msg.setReplyText(replyText);
        msg.setReplySentiment(sentiment);
        msg.setStatus("REPLIED");
        msg.setRepliedAt(Instant.now());
        msg.touch();
        msg = messageRepository.save(msg);

        MarketingLinkedInCampaign campaign = campaignRepository.findByIdAndTenantId(msg.getCampaignId(), tenant).orElse(null);
        if (campaign != null) {
            if (!"SENT".equals(msg.getStatus()) && msg.getSentAt() == null) {
                campaign.setSentCount(campaign.getSentCount() + 1);
            }
            if (!alreadyReplied) {
                campaign.setRepliedCount(campaign.getRepliedCount() + 1);
            }
            campaign.touch();
            campaignRepository.save(campaign);
        }

        if (msg.getLeadId() != null) {
            leadRepository.findByIdAndTenantId(msg.getLeadId(), tenant).ifPresent(lead -> {
                if ("INTERESTED".equals(sentiment) || "MEETING_REQUESTED".equals(sentiment)) {
                    lead.setStatus("HOT");
                    if ("INITIAL_CONTACT".equals(lead.getPipeline())) {
                        lead.setPipeline("QUALIFICATION");
                    }
                    lead.setScore(Math.max(lead.getScore(), 85));
                }
                lead.touch();
                leadRepository.save(lead);
            });
            logLeadInteraction(tenant, msg.getLeadId(),
                    "[LinkedIn Reply · " + sentiment + "] " + preview(replyText, 300),
                    actor != null && !actor.isBlank() ? actor : "Prospect Reply");
        }
        return toMessageDto(msg);
    }

    // ── GROQ PERSONALIZATION ─────────────────────────────────────────────────

    private record GeneratedSequence(String connectionNote, String dmMessage, String followUpMessage) {}

    private Map<UUID, GeneratedSequence> generateBatchSequences(
            List<MarketingLead> leads,
            String valueProposition,
            String ctaText) {
        Map<UUID, GeneratedSequence> map = new LinkedHashMap<>();
        int chunkSize = 8;
        int maxAiLeads = Math.min(leads.size(), 24);
        for (int start = 0; start < maxAiLeads; start += chunkSize) {
            List<MarketingLead> chunk = leads.subList(start, Math.min(start + chunkSize, maxAiLeads));
            try {
                map.putAll(callGroqBatch(chunk, valueProposition, ctaText));
            } catch (Exception e) {
                log.warn("Groq LinkedIn DM batch fallback activated: {}", e.getMessage());
            }
        }
        return map;
    }

    private Map<UUID, GeneratedSequence> callGroqBatch(
            List<MarketingLead> leads,
            String valueProposition,
            String ctaText) {
        String prop = (valueProposition != null && !valueProposition.isBlank())
                ? valueProposition
                : "O2i Enterprise AI & turnkey field solutions tailored to their industry";
        String cta = (ctaText != null && !ctaText.isBlank())
                ? ctaText
                : "Open to a quick 10-minute intro call this week?";

        StringBuilder leadsJson = new StringBuilder("[");
        for (int i = 0; i < leads.size(); i++) {
            MarketingLead l = leads.get(i);
            if (i > 0) leadsJson.append(",");
            leadsJson.append(String.format(
                    "{\"id\":\"%s\",\"name\":%s,\"company\":%s,\"designation\":%s,\"category\":%s,\"interest\":%s}",
                    l.getId(),
                    quoteJson(l.getName()),
                    quoteJson(l.getCompany()),
                    quoteJson(l.getDesignation()),
                    quoteJson(l.getCategoryName()),
                    quoteJson(l.getInterest())
            ));
        }
        leadsJson.append("]");

        String sys = """
                You are a senior B2B enterprise LinkedIn outreach specialist.
                Generate human, concise, non-spammy LinkedIn outreach sequences for each lead.
                Rules:
                - connectionNote: under 270 characters, natural greeting referencing company/role/interest.
                - dmMessage: 45-85 words, conversational B2B DM referencing their specific role, company, and interest/category + our value proposition + clear soft CTA. No markdown, no hashtags, no brackets.
                - followUpMessage: 25-45 words polite follow-up for 4 days later.
                Return ONLY valid JSON:
                {"items":[{"id":"<lead-uuid>","connectionNote":"...","dmMessage":"...","followUpMessage":"..."}]}
                """;
        String usr = "Our Value Proposition: " + prop + "\nCall to Action: " + cta + "\nLeads:\n" + leadsJson;

        JsonNode root = groqContentGenerator.generateStructuredJson(sys, usr);
        Map<UUID, GeneratedSequence> out = new LinkedHashMap<>();
        JsonNode items = root.path("items");
        if (items.isArray()) {
            for (JsonNode item : items) {
                try {
                    UUID lid = UUID.fromString(item.path("id").asText("").trim());
                    String conn = trimLength(item.path("connectionNote").asText(""), 295);
                    String dm = item.path("dmMessage").asText("").trim();
                    String fu = item.path("followUpMessage").asText("").trim();
                    if (!dm.isBlank()) {
                        out.put(lid, new GeneratedSequence(conn, dm, fu));
                    }
                } catch (Exception ignored) {}
            }
        }
        return out;
    }

    private GeneratedSequence generateSingleSequence(MarketingLead lead, String valueProposition, String ctaText) {
        try {
            Map<UUID, GeneratedSequence> map = callGroqBatch(List.of(lead), valueProposition, ctaText);
            if (map.containsKey(lead.getId())) {
                return map.get(lead.getId());
            }
        } catch (Exception e) {
            log.warn("Groq single LinkedIn draft fallback: {}", e.getMessage());
        }
        return buildFallbackSequence(lead, valueProposition, ctaText);
    }

    private GeneratedSequence buildFallbackSequence(MarketingLead lead, String valueProposition, String ctaText) {
        String firstName = firstName(lead.getName());
        String company = nonBlank(lead.getCompany(), "your organization");
        String topic = nonBlank(lead.getInterest(), nonBlank(lead.getCategoryName(), "operational AI & field systems"));
        String role = nonBlank(lead.getDesignation(), "leadership");
        String prop = nonBlank(valueProposition, "how teams like yours accelerate deployment and cut operational friction");
        String cta = nonBlank(ctaText, "Would you be open to a quick 10-minute chat this week?");

        String conn = trimLength("Hi " + firstName + ", noticed your work as " + role + " at " + company
                + " around " + topic + ". Would love to connect and stay in touch!", 290);
        String dm = "Hi " + firstName + ", thanks for connecting!\n\n"
                + "Seeing your focus at " + company + " on " + topic + ", I wanted to share " + prop + ".\n\n"
                + cta;
        String fu = "Hi " + firstName + ", just circling back on my previous note regarding " + topic
                + " for " + company + ". Happy to send over a 1-page overview or brief walkthrough whenever convenient.";
        return new GeneratedSequence(conn, dm, fu);
    }

    // ── UNIPILE CLOUD API HELPERS ────────────────────────────────────────────

    private String lookupUnipileUserId(String accountId, String publicIdentifier) throws Exception {
        String url = normalizeBaseUrl(unipileDsn) + "/api/v1/users/" + publicIdentifier + "?account_id=" + accountId;
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .timeout(Duration.ofSeconds(15))
                .header("X-API-KEY", unipileApiKey)
                .header("Accept", "application/json")
                .GET()
                .build();
        HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
        if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Could not resolve LinkedIn profile via Unipile (" + resp.statusCode() + ")");
        }
        JsonNode json = objectMapper.readTree(resp.body());
        String providerId = json.path("provider_id").asText("");
        if (providerId.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Unipile did not return provider_id for " + publicIdentifier);
        }
        return providerId;
    }

    private String startUnipileChat(String accountId, String providerId, String text) throws Exception {
        ObjectNode body = objectMapper.createObjectNode();
        body.put("account_id", accountId);
        body.putArray("attendees_ids").add(providerId);
        body.put("text", text);

        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(normalizeBaseUrl(unipileDsn) + "/api/v1/chats"))
                .timeout(Duration.ofSeconds(20))
                .header("X-API-KEY", unipileApiKey)
                .header("Content-Type", "application/json")
                .header("Accept", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body)))
                .build();
        HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
        if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Unipile DM failed (" + resp.statusCode() + "): " + resp.body());
        }
        JsonNode json = objectMapper.readTree(resp.body());
        return json.path("chat_id").asText(json.path("id").asText(""));
    }

    private void sendUnipileChatMessage(String chatId, String text) throws Exception {
        ObjectNode body = objectMapper.createObjectNode();
        body.put("text", text);
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(normalizeBaseUrl(unipileDsn) + "/api/v1/chats/" + chatId + "/messages"))
                .timeout(Duration.ofSeconds(20))
                .header("X-API-KEY", unipileApiKey)
                .header("Content-Type", "application/json")
                .header("Accept", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body)))
                .build();
        HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
        if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Unipile follow-up failed (" + resp.statusCode() + ")");
        }
    }

    // ── HELPERS & DTOS ───────────────────────────────────────────────────────

    private MarketingLinkedInAccount resolveCampaignAccount(UUID tenant, MarketingLinkedInCampaign campaign) {
        if (campaign.getAccountId() != null) {
            MarketingLinkedInAccount acc = accountRepository.findByIdAndTenantId(campaign.getAccountId(), tenant).orElse(null);
            if (acc != null) return acc;
        }
        List<MarketingLinkedInAccount> all = ensureDefaultAccount(tenant);
        return all.isEmpty() ? null : all.get(0);
    }

    private void logLeadInteraction(UUID tenant, UUID leadId, String note, String actor) {
        if (leadId == null) return;
        leadRepository.findByIdAndTenantId(leadId, tenant).ifPresent(lead -> {
            interactionRepository.save(new MarketingLeadInteraction(
                    UUID.randomUUID(), tenant, leadId, "LinkedIn", note, actor
            ));
            lead.touch();
            leadRepository.save(lead);
        });
    }

    private static String stepBody(MarketingLinkedInMessage msg, String step) {
        return switch (step) {
            case "CONNECTION" -> msg.getConnectionNote() != null ? msg.getConnectionNote() : "";
            case "FOLLOW_UP" -> msg.getFollowUpMessage() != null ? msg.getFollowUpMessage() : "";
            default -> msg.getDmMessage() != null ? msg.getDmMessage() : "";
        };
    }

    private static String classifyReplySentiment(String text) {
        String lower = text.toLowerCase(Locale.ROOT);
        if (lower.contains("call") || lower.contains("meeting") || lower.contains("demo")
                || lower.contains("zoom") || lower.contains("calendly") || lower.contains("schedule")) {
            return "MEETING_REQUESTED";
        }
        if (lower.contains("not interested") || lower.contains("unsubscribe") || lower.contains("stop")
                || lower.contains("no thanks") || lower.contains("remove me")) {
            return "NOT_INTERESTED";
        }
        if (lower.contains("interested") || lower.contains("send") || lower.contains("brochure")
                || lower.contains("share") || lower.contains("price") || lower.contains("details")
                || lower.contains("sure") || lower.contains("yes")) {
            return "INTERESTED";
        }
        return "NEUTRAL";
    }

    private Map<String, Object> toAccountDto(MarketingLinkedInAccount a) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", a.getId().toString());
        m.put("accountName", a.getAccountName());
        m.put("profileUrl", a.getProfileUrl() != null ? a.getProfileUrl() : "");
        m.put("mode", a.getMode());
        m.put("externalAccountId", a.getExternalAccountId() != null ? a.getExternalAccountId() : "");
        m.put("dailyDmLimit", a.getDailyDmLimit());
        m.put("dailyConnectLimit", a.getDailyConnectLimit());
        m.put("sentToday", a.getSentToday());
        m.put("status", a.getStatus());
        return m;
    }

    private Map<String, Object> toCampaignDto(MarketingLinkedInCampaign c) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", c.getId().toString());
        m.put("name", c.getName());
        m.put("categoryId", c.getCategoryId() != null ? c.getCategoryId().toString() : "");
        m.put("categoryName", c.getCategoryName() != null ? c.getCategoryName() : "");
        m.put("accountId", c.getAccountId() != null ? c.getAccountId().toString() : "");
        m.put("dispatchMode", c.getDispatchMode());
        m.put("valueProposition", c.getValueProposition() != null ? c.getValueProposition() : "");
        m.put("ctaText", c.getCtaText() != null ? c.getCtaText() : "");
        m.put("status", c.getStatus());
        m.put("totalItems", c.getTotalItems());
        m.put("sentCount", c.getSentCount());
        m.put("repliedCount", c.getRepliedCount());
        m.put("updatedAt", c.getUpdatedAt() != null ? c.getUpdatedAt().toString() : "");
        return m;
    }

    private Map<String, Object> toMessageDto(MarketingLinkedInMessage msg) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", msg.getId().toString());
        m.put("campaignId", msg.getCampaignId().toString());
        m.put("leadId", msg.getLeadId() != null ? msg.getLeadId().toString() : "");
        m.put("leadName", msg.getLeadName());
        m.put("company", msg.getCompany() != null ? msg.getCompany() : "");
        m.put("designation", msg.getDesignation() != null ? msg.getDesignation() : "");
        m.put("interest", msg.getInterest() != null ? msg.getInterest() : "");
        m.put("linkedinUrl", msg.getLinkedinUrl() != null ? msg.getLinkedinUrl() : "");
        m.put("connectionNote", msg.getConnectionNote() != null ? msg.getConnectionNote() : "");
        m.put("dmMessage", msg.getDmMessage() != null ? msg.getDmMessage() : "");
        m.put("followUpMessage", msg.getFollowUpMessage() != null ? msg.getFollowUpMessage() : "");
        m.put("activeStep", msg.getActiveStep());
        m.put("status", msg.getStatus());
        m.put("replyText", msg.getReplyText() != null ? msg.getReplyText() : "");
        m.put("replySentiment", msg.getReplySentiment() != null ? msg.getReplySentiment() : "");
        m.put("errorMessage", msg.getErrorMessage() != null ? msg.getErrorMessage() : "");
        m.put("sentAt", msg.getSentAt() != null ? msg.getSentAt().toString() : "");
        m.put("repliedAt", msg.getRepliedAt() != null ? msg.getRepliedAt().toString() : "");
        return m;
    }

    private static String extractLinkedInSlug(String url) {
        if (url == null || url.isBlank()) return "";
        Matcher m = LINKEDIN_SLUG_PATTERN.matcher(url);
        return m.find() ? m.group(1) : "";
    }

    private static String normalizeBaseUrl(String raw) {
        String s = raw == null ? "" : raw.trim();
        while (s.endsWith("/")) s = s.substring(0, s.length() - 1);
        if (!s.isEmpty() && !s.startsWith("http://") && !s.startsWith("https://")) {
            s = "https://" + s;
        }
        return s;
    }

    private static String firstNonBlank(String a, String b) {
        if (a != null && !a.isBlank()) return a.trim();
        return b != null ? b.trim() : "";
    }

    private static String nonBlank(String s, String fallback) {
        return (s != null && !s.isBlank()) ? s.trim() : fallback;
    }

    private static String firstName(String full) {
        if (full == null || full.isBlank()) return "there";
        String clean = full.trim();
        int sp = clean.indexOf(' ');
        return sp > 0 ? clean.substring(0, sp) : clean;
    }

    private static String trimLength(String s, int max) {
        if (s == null) return "";
        String t = s.trim();
        return t.length() <= max ? t : t.substring(0, max - 1) + "…";
    }

    private static String preview(String s, int max) {
        return trimLength(s == null ? "" : s.replace('\n', ' '), max);
    }

    private String quoteJson(String s) {
        try {
            return objectMapper.writeValueAsString(s != null ? s : "");
        } catch (Exception e) {
            return "\"\"";
        }
    }
}
