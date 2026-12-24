package com.example.agentic_ai_platform.marketing.controller;

import com.example.agentic_ai_platform.marketing.service.LinkedInOutreachService;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;

@RestController
public class LinkedInOutreachController {

    private final LinkedInOutreachService service;

    public record AccountRequest(
            String id,
            String accountName,
            String profileUrl,
            String mode,
            String externalAccountId,
            Integer dailyDmLimit,
            Integer dailyConnectLimit,
            String status
    ) {}

    public record HostedAuthRequest(String successRedirectUrl) {}

    public record CreateCampaignRequest(
            String name,
            String categoryId,
            List<String> leadIds,
            String accountId,
            String dispatchMode,
            String statusFilter,
            String valueProposition,
            String ctaText,
            Boolean useAi
    ) {}

    public record GenerateDraftRequest(String valueProposition, String ctaText) {}

    public record UpdateMessageRequest(
            String linkedinUrl,
            String connectionNote,
            String dmMessage,
            String followUpMessage,
            String activeStep
    ) {}

    public record MarkSentRequest(String step, Boolean force) {}

    public record ReplyRequest(String replyText) {}

    public record ExtensionResultRequest(
            Boolean success,
            String step,
            String resolvedLinkedinUrl,
            String errorMessage
    ) {}

    public record ExtensionRepliesRequest(List<Map<String, String>> replies) {}

    public LinkedInOutreachController(LinkedInOutreachService service) {
        this.service = service;
    }

    @GetMapping("/api/marketing/linkedin/status")
    public Map<String, Object> status(JwtAuthenticationToken auth) {
        return service.getIntegrationStatus(tenantId(auth));
    }

    @GetMapping("/api/marketing/linkedin/overview")
    public Map<String, Object> overview(JwtAuthenticationToken auth) {
        UUID tenant = tenantId(auth);
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("integration", service.getIntegrationStatus(tenant));
        m.put("accounts", service.listAccounts(tenant));
        m.put("campaigns", service.listCampaigns(tenant));
        return m;
    }

    // ── ACCOUNTS & CLOUD CONNECT ─────────────────────────────────────────────

    @GetMapping("/api/marketing/linkedin/accounts")
    public List<Map<String, Object>> listAccounts(JwtAuthenticationToken auth) {
        return service.listAccounts(tenantId(auth));
    }

    @PostMapping("/api/marketing/linkedin/accounts")
    public Map<String, Object> saveAccount(@RequestBody AccountRequest req, JwtAuthenticationToken auth) {
        if (req == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Account payload required");
        return service.saveAccount(
                tenantId(auth),
                req.id(),
                req.accountName(),
                req.profileUrl(),
                req.mode(),
                req.externalAccountId(),
                req.dailyDmLimit(),
                req.dailyConnectLimit(),
                req.status()
        );
    }

    @DeleteMapping("/api/marketing/linkedin/accounts/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteAccount(@PathVariable UUID id, JwtAuthenticationToken auth) {
        service.deleteAccount(tenantId(auth), id);
    }

    @PostMapping("/api/marketing/linkedin/hosted-auth")
    public Map<String, Object> hostedAuth(@RequestBody(required = false) HostedAuthRequest req, JwtAuthenticationToken auth) {
        return service.createHostedAuthLink(tenantId(auth), req != null ? req.successRedirectUrl() : null);
    }

    // ── CAMPAIGNS & AI DRAFTING ──────────────────────────────────────────────

    @GetMapping("/api/marketing/linkedin/campaigns")
    public List<Map<String, Object>> listCampaigns(JwtAuthenticationToken auth) {
        return service.listCampaigns(tenantId(auth));
    }

    @PostMapping("/api/marketing/linkedin/campaigns")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> createCampaign(@RequestBody CreateCampaignRequest req, JwtAuthenticationToken auth) {
        if (req == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Campaign payload required");
        return service.createCampaign(
                tenantId(auth),
                req.name(),
                req.categoryId(),
                req.leadIds(),
                req.accountId(),
                req.dispatchMode(),
                req.statusFilter(),
                req.valueProposition(),
                req.ctaText(),
                req.useAi() == null || req.useAi()
        );
    }

    @DeleteMapping("/api/marketing/linkedin/campaigns/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteCampaign(@PathVariable UUID id, JwtAuthenticationToken auth) {
        service.deleteCampaign(tenantId(auth), id);
    }

    @GetMapping("/api/marketing/linkedin/campaigns/{id}/messages")
    public List<Map<String, Object>> campaignMessages(@PathVariable UUID id, JwtAuthenticationToken auth) {
        return service.listCampaignMessages(tenantId(auth), id);
    }

    @PostMapping("/api/marketing/linkedin/leads/{leadId}/generate-draft")
    public Map<String, Object> generateLeadDraft(
            @PathVariable UUID leadId,
            @RequestBody(required = false) GenerateDraftRequest req,
            JwtAuthenticationToken auth) {
        return service.generateDraftForLead(
                tenantId(auth),
                leadId,
                req != null ? req.valueProposition() : null,
                req != null ? req.ctaText() : null
        );
    }

    // ── MESSAGE EDITING, DISPATCH & REPLY INBOX ──────────────────────────────

    @PutMapping("/api/marketing/linkedin/messages/{id}")
    public Map<String, Object> updateMessage(
            @PathVariable UUID id,
            @RequestBody UpdateMessageRequest req,
            JwtAuthenticationToken auth) {
        if (req == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Update payload required");
        return service.updateMessage(
                tenantId(auth),
                id,
                req.linkedinUrl(),
                req.connectionNote(),
                req.dmMessage(),
                req.followUpMessage(),
                req.activeStep()
        );
    }

    @PostMapping("/api/marketing/linkedin/messages/{id}/mark-sent")
    public Map<String, Object> markSent(
            @PathVariable UUID id,
            @RequestBody(required = false) MarkSentRequest req,
            JwtAuthenticationToken auth) {
        String actor = auth.getToken().getClaimAsString("email");
        return service.markMessageSent(
                tenantId(auth),
                id,
                req != null ? req.step() : null,
                actor != null ? actor : "Team",
                req != null && Boolean.TRUE.equals(req.force())
        );
    }

    @PostMapping("/api/marketing/linkedin/messages/{id}/auto-send")
    public Map<String, Object> autoSend(
            @PathVariable UUID id,
            @RequestBody(required = false) MarkSentRequest req,
            JwtAuthenticationToken auth) {
        String actor = auth.getToken().getClaimAsString("email");
        return service.autoSendMessage(
                tenantId(auth),
                id,
                req != null ? req.step() : null,
                actor != null ? actor : "LinkedIn Auto"
        );
    }

    @PostMapping("/api/marketing/linkedin/messages/{id}/skip")
    public Map<String, Object> skip(@PathVariable UUID id, JwtAuthenticationToken auth) {
        return service.skipMessage(tenantId(auth), id);
    }

    @PostMapping("/api/marketing/linkedin/messages/{id}/reply")
    public Map<String, Object> recordReply(
            @PathVariable UUID id,
            @RequestBody ReplyRequest req,
            JwtAuthenticationToken auth) {
        if (req == null || req.replyText() == null || req.replyText().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Reply text is required");
        }
        String actor = auth.getToken().getClaimAsString("email");
        return service.recordReply(tenantId(auth), id, req.replyText(), actor);
    }

    // ── CHROME EXTENSION AUTO-RUNNER & REPLY SYNC ────────────────────────────

    @PostMapping("/api/marketing/linkedin/campaigns/{id}/start-auto")
    public Map<String, Object> startAutoCampaign(@PathVariable UUID id, JwtAuthenticationToken auth) {
        return service.startAutoCampaign(tenantId(auth), id);
    }

    @PostMapping("/api/marketing/linkedin/campaigns/{id}/pause-auto")
    public Map<String, Object> pauseAutoCampaign(@PathVariable UUID id, JwtAuthenticationToken auth) {
        return service.pauseAutoCampaign(tenantId(auth), id);
    }

    @PostMapping("/api/marketing/linkedin/campaigns/{id}/retry-failed")
    public Map<String, Object> retryFailed(@PathVariable UUID id, JwtAuthenticationToken auth) {
        return service.retryFailedMessages(tenantId(auth), id);
    }

    @PostMapping("/api/marketing/linkedin/campaigns/{id}/requeue-all")
    public Map<String, Object> requeueAll(
            @PathVariable UUID id,
            @org.springframework.web.bind.annotation.RequestParam(required = false) String step,
            JwtAuthenticationToken auth) {
        return service.requeueAllMessages(tenantId(auth), id, step);
    }

    @GetMapping("/api/marketing/linkedin/extension/next-job")
    public Map<String, Object> extensionNextJob(
            @org.springframework.web.bind.annotation.RequestParam(required = false) String campaignId,
            JwtAuthenticationToken auth) {
        return service.getNextExtensionJob(tenantId(auth), campaignId);
    }

    @PostMapping("/api/marketing/linkedin/messages/{id}/extension-result")
    public Map<String, Object> extensionResult(
            @PathVariable UUID id,
            @RequestBody ExtensionResultRequest req,
            JwtAuthenticationToken auth) {
        String actor = auth.getToken().getClaimAsString("email");
        return service.recordExtensionResult(
                tenantId(auth),
                id,
                req != null && Boolean.TRUE.equals(req.success()),
                req != null ? req.step() : null,
                req != null ? req.resolvedLinkedinUrl() : null,
                req != null ? req.errorMessage() : null,
                actor != null && !actor.isBlank() ? actor : "LinkedIn Extension"
        );
    }

    @PostMapping("/api/marketing/linkedin/extension/sync-replies")
    public Map<String, Object> extensionSyncReplies(
            @RequestBody(required = false) ExtensionRepliesRequest req,
            JwtAuthenticationToken auth) {
        String actor = auth.getToken().getClaimAsString("email");
        return service.syncRepliesFromExtension(
                tenantId(auth),
                req != null ? req.replies() : List.of(),
                actor != null && !actor.isBlank() ? actor : "LinkedIn Extension Sync"
        );
    }

    // ── PUBLIC WEBHOOK FOR UNIPILE CLOUD INCOMING REPLIES ────────────────────

    @PostMapping("/api/public/linkedin/webhook")
    public Map<String, Object> unipileWebhook(
            @RequestBody(required = false) JsonNode payload,
            @RequestHeader(value = "X-Unipile-Secret", required = false) String secret) {
        return service.handleUnipileWebhook(payload, secret);
    }

    private UUID tenantId(JwtAuthenticationToken auth) {
        try {
            return UUID.fromString(auth.getToken().getClaimAsString("tenant_id"));
        } catch (RuntimeException e) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Token has no valid tenant_id claim");
        }
    }
}
