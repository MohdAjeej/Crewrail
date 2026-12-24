package com.example.agentic_ai_platform.marketing.controller;

import com.example.agentic_ai_platform.marketing.dto.MarketingContactResponse;
import com.example.agentic_ai_platform.marketing.entity.MarketingCampaign;
import com.example.agentic_ai_platform.marketing.repository.MarketingCampaignEventRepository;
import com.example.agentic_ai_platform.marketing.repository.MarketingCampaignRepository;
import com.example.agentic_ai_platform.marketing.service.MarketingCustomerListService;
import com.example.agentic_ai_platform.marketing.service.TenantMailService;
import jakarta.mail.internet.MimeMessage;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/marketing/campaigns")
public class MarketingCampaignController {

    private static final Logger log = LoggerFactory.getLogger(MarketingCampaignController.class);

    private final JavaMailSender mailSender;
    private final MarketingCustomerListService customerLists;
    private final MarketingCampaignRepository campaignRepository;
    private final MarketingCampaignEventRepository eventRepository;
    private final TenantMailService tenantMailService;
    private final String fromAddress;
    private final String mailHost;
    private final String allowedSendersConfig;
    private final int batchSize;
    private final int pauseSeconds;

    @Value("${app.marketing.tracking.base-url:http://localhost:9095}")
    private String trackingBaseUrl = "http://localhost:9095";
    private final ExecutorService executorService = Executors.newVirtualThreadPerTaskExecutor();

    private final Map<UUID, CampaignState> campaigns = new ConcurrentHashMap<>();
    private final Map<UUID, Future<?>> runningTasks = new ConcurrentHashMap<>();
    private final Set<UUID> deletedCampaignIds = ConcurrentHashMap.newKeySet();

    public record SendBulkRequest(
            String campaignName,
            String targetDomain,
            String subject,
            String contentHtml,
            String senderName,
            String replyTo,
            String cc,
            String bcc,
            List<String> variables
    ) {}

    private String[] parseEmailList(String raw) {
        if (raw == null || raw.isBlank()) {
            return new String[0];
        }
        return Arrays.stream(raw.split("[,;\\s]+"))
                .map(String::trim)
                .filter(s -> !s.isBlank() && s.contains("@") && s.contains("."))
                .distinct()
                .toArray(String[]::new);
    }

    public record CampaignAttachment(String filename, String contentType, byte[] data) {}

    public record CampaignState(
            UUID campaignId,
            UUID tenantId,
            String campaignName,
            String targetDomain,
            String subject,
            String status,
            int totalRecipients,
            int sentCount,
            int deliveredCount,
            int openedCount,
            int clickedCount,
            int bouncedCount,
            Instant dispatchedAt,
            Instant completedAt
    ) {}

    public MarketingCampaignController(
            JavaMailSender mailSender,
            MarketingCustomerListService customerLists,
            MarketingCampaignRepository campaignRepository,
            MarketingCampaignEventRepository eventRepository,
            TenantMailService tenantMailService,
            @Value("${spring.mail.from:verified-sender@example.com}") String fromAddress,
            @Value("${spring.mail.host:}") String mailHost,
            @Value("${app.marketing.allowed-senders:}") String allowedSendersConfig,
            @Value("${app.marketing.mail.rate-limit.batch-size:25}") int batchSize,
            @Value("${app.marketing.mail.rate-limit.pause-seconds:60}") int pauseSeconds) {
        this.mailSender = mailSender;
        this.customerLists = customerLists;
        this.campaignRepository = campaignRepository;
        this.eventRepository = eventRepository;
        this.tenantMailService = tenantMailService;
        this.fromAddress = fromAddress;
        this.mailHost = mailHost;
        this.allowedSendersConfig = allowedSendersConfig;
        this.batchSize = batchSize > 0 ? batchSize : 25;
        this.pauseSeconds = pauseSeconds >= 0 ? pauseSeconds : 60;
    }

    private CampaignState toState(MarketingCampaign entity) {
        int opens = entity.getOpenedCount();
        int clicks = entity.getClickedCount();
        try {
            opens = (int) eventRepository.countUniqueRecipientsByCampaignAndEventType(entity.getTenantId(), entity.getCampaignId(), "OPEN");
            clicks = (int) eventRepository.countUniqueRecipientsByCampaignAndEventType(entity.getTenantId(), entity.getCampaignId(), "CLICK");
        } catch (Exception ignored) {}
        return new CampaignState(
                entity.getCampaignId(),
                entity.getTenantId(),
                entity.getCampaignName(),
                entity.getTargetDomain(),
                entity.getSubject(),
                entity.getStatus(),
                entity.getTotalRecipients(),
                entity.getSentCount(),
                entity.getDeliveredCount(),
                opens,
                clicks,
                entity.getBouncedCount(),
                entity.getDispatchedAt(),
                entity.getCompletedAt()
        );
    }

    private void persistCampaign(CampaignState state) {
        if (deletedCampaignIds.contains(state.campaignId())) {
            return;
        }
        campaigns.put(state.campaignId(), state);
        try {
            campaignRepository.save(new MarketingCampaign(
                    state.campaignId(),
                    state.tenantId(),
                    state.campaignName(),
                    state.targetDomain(),
                    state.subject(),
                    state.status(),
                    state.totalRecipients(),
                    state.sentCount(),
                    state.deliveredCount(),
                    state.openedCount(),
                    state.clickedCount(),
                    state.bouncedCount(),
                    state.dispatchedAt(),
                    state.completedAt()
            ));
        } catch (Exception e) {
            log.warn("Could not persist campaign {} to DB: {}", state.campaignId(), e.getMessage());
        }
    }

    @GetMapping
    public List<CampaignState> listCampaigns(JwtAuthenticationToken auth) {
        UUID tenant = tenantId(auth);
        return campaignRepository.findAllByTenantIdOrderByDispatchedAtDesc(tenant).stream()
                .map(entity -> {
                    CampaignState live = campaigns.get(entity.getCampaignId());
                    if (live != null && "SENDING".equals(live.status())) {
                        return live;
                    }
                    return toState(entity);
                })
                .toList();
    }

    @GetMapping("/mail-settings")
    public Map<String, Object> getMailSettings(JwtAuthenticationToken auth) {
        return tenantMailService.getSettingsDto(tenantId(auth));
    }

    @org.springframework.web.bind.annotation.PutMapping("/mail-settings")
    public Map<String, Object> updateMailSettings(
            @org.springframework.web.bind.annotation.RequestBody Map<String, Object> body,
            JwtAuthenticationToken auth) {
        return tenantMailService.updateSettings(tenantId(auth), body);
    }

    @PostMapping("/mail-settings/test")
    public Map<String, Object> testMailSettings(
            @org.springframework.web.bind.annotation.RequestBody Map<String, String> body,
            JwtAuthenticationToken auth) {
        String to = body != null ? body.get("to") : null;
        if (to == null || to.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Recipient email ('to') is required");
        }
        try {
            return tenantMailService.sendTestEmail(tenantId(auth), to);
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Test email failed: " + e.getMessage());
        }
    }

    @GetMapping("/sender-config")
    public Map<String, Object> getSenderConfig(JwtAuthenticationToken auth) {
        TenantMailService.ResolvedMailContext ctx = tenantMailService.resolveMailContext(tenantId(auth));
        return Map.of(
                "smtpConfigured", ctx.smtpConfigured(),
                "dedicatedSender", ctx.dedicatedSender(),
                "defaultSender", ctx.fromEmail(),
                "defaultSenderName", ctx.fromName(),
                "replyTo", ctx.replyToEmail(),
                "allowedSenders", ctx.allowedSenders(),
                "batchSize", batchSize,
                "pauseSeconds", pauseSeconds,
                "rateLimitNotice", batchSize + " emails per minute with " + pauseSeconds + "s cooldown (Safe Mode)"
        );
    }

    @PostMapping("/send-bulk")
    public ResponseEntity<?> sendBulk(@RequestParam String campaignName, @RequestParam(required = false) String targetDomain,
            @RequestParam(required = false) UUID targetListId,
            @RequestParam(required = false) String directEmail,
            @RequestParam(required = false) String directFirstName,
            @RequestParam(required = false) String directLastName,
            @RequestParam(required = false) String directCompany,
            @RequestParam String subject, @RequestParam String contentHtml,
            @RequestParam(required = false) String fromEmail, @RequestParam(required = false) String senderName,
            @RequestParam(required = false) String replyTo,
            @RequestParam(required = false) String inReplyTo,
            @RequestParam(required = false) String cc,
            @RequestParam(required = false) String bcc,
            @RequestParam(required = false) List<String> variables,
            @RequestPart(value = "attachment", required = false) MultipartFile attachment,
            @RequestPart(value = "attachments", required = false) List<MultipartFile> attachments,
            JwtAuthenticationToken auth) {
        SendBulkRequest request = new SendBulkRequest(campaignName, targetDomain, subject, contentHtml, senderName, replyTo, cc, bcc, variables);
        UUID tenant = tenantId(auth);
        UUID campaignId = UUID.randomUUID();

        final String[] ccAddresses = parseEmailList(cc);
        final String[] bccAddresses = parseEmailList(bcc);

        TenantMailService.ResolvedMailContext mailCtx = tenantMailService.resolveMailContext(tenant);
        String effectiveFrom = mailCtx.dedicatedSender()
                ? mailCtx.fromEmail()
                : ((fromEmail != null && !fromEmail.isBlank() && mailCtx.allowedSenders().contains(fromEmail.trim()))
                        ? fromEmail.trim()
                        : mailCtx.fromEmail());
        String effectiveSenderName = (senderName != null && !senderName.isBlank()) ? senderName.trim() : mailCtx.fromName();
        String effectiveReplyTo = (replyTo != null && !replyTo.isBlank()) ? replyTo.trim() : mailCtx.replyToEmail();
        JavaMailSender activeMailSender = mailCtx.sender();
        boolean activeSmtpConfigured = mailCtx.smtpConfigured();

        List<MarketingContactResponse> recipients;
        String campaignTarget;

        if (directEmail != null && !directEmail.isBlank()) {
            String fName = (directFirstName != null && !directFirstName.isBlank()) ? directFirstName.trim() : "Valued Customer";
            String lName = (directLastName != null && !directLastName.isBlank()) ? directLastName.trim() : "";
            String comp = (directCompany != null && !directCompany.isBlank()) ? directCompany.trim() : "Oxygen to Innovation";
            recipients = List.of(new MarketingContactResponse(
                    UUID.randomUUID(), directEmail.trim(), fName, lName, comp,
                    "Lead", "General", "Global", null, "ACTIVE", java.math.BigDecimal.ZERO, Instant.now()
            ));
            campaignTarget = directEmail.trim();
        } else if (targetListId != null) {
            recipients = customerLists.members(tenant, targetListId);
            campaignTarget = "list:" + targetListId;
        } else if (targetDomain != null && !targetDomain.isBlank()) {
            String domain = targetDomain.trim().toLowerCase();
            recipients = customerLists.contacts(tenant).stream().filter(c -> c.email() != null
                    && c.email().toLowerCase().endsWith("@" + domain)).toList();
            campaignTarget = domain;
        } else {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a target domain, saved list, or enter a direct recipient email");
        }

        if (recipients.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "No contacts found for the selected audience");
        }

        int total = recipients.size();
        Instant now = Instant.now();

        // Safely extract multiple attachment bytes synchronously before entering background worker
        final List<CampaignAttachment> emailAttachments = new ArrayList<>();
        long totalAttachmentBytes = 0;

        if (attachment != null && !attachment.isEmpty()) {
            totalAttachmentBytes += attachment.getSize();
            try {
                String aName = attachment.getOriginalFilename() == null ? "attachment" : attachment.getOriginalFilename().replaceAll("[\\\\/]", "_");
                String aType = attachment.getContentType() == null ? "application/octet-stream" : attachment.getContentType();
                emailAttachments.add(new CampaignAttachment(aName, aType, attachment.getBytes()));
            } catch (Exception e) {
                throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Failed to read attachment file: " + e.getMessage());
            }
        }

        if (attachments != null) {
            for (MultipartFile file : attachments) {
                if (file != null && !file.isEmpty()) {
                    totalAttachmentBytes += file.getSize();
                    try {
                        String aName = file.getOriginalFilename() == null ? "attachment" : file.getOriginalFilename().replaceAll("[\\\\/]", "_");
                        String aType = file.getContentType() == null ? "application/octet-stream" : file.getContentType();
                        emailAttachments.add(new CampaignAttachment(aName, aType, file.getBytes()));
                    } catch (Exception e) {
                        throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Failed to read attachment file: " + e.getMessage());
                    }
                }
            }
        }

        if (totalAttachmentBytes > 25L * 1024 * 1024) {
            throw new IllegalArgumentException("Total attachments size exceeds 25 MiB standard email limit");
        }

        // Fast path: Single direct recipient (e.g. test email or proposal transmission)
        if (total == 1) {
            MarketingContactResponse contact = recipients.getFirst();
            int sent = 0;
            String lastError = null;
            try {
                String html = personalizeHtml(request.contentHtml(), contact, request.senderName());
                String personalizedSubject = personalizeSubject(request.subject() == null ? "" : request.subject(), contact, request.senderName());
                var message = activeMailSender.createMimeMessage();
                var helper = new MimeMessageHelper(message, true, "UTF-8");
                if (effectiveSenderName != null && !effectiveSenderName.isBlank()) {
                    helper.setFrom(effectiveFrom, effectiveSenderName);
                } else {
                    helper.setFrom(effectiveFrom);
                }
                helper.setTo(contact.email());
                if (ccAddresses.length > 0) {
                    helper.setCc(ccAddresses);
                }
                if (bccAddresses.length > 0) {
                    helper.setBcc(bccAddresses);
                }
                helper.setSubject(personalizedSubject);
                String trackedHtml = injectTracking(html, campaignId, contact.email());
                helper.setText(trackedHtml, true);
                message.setHeader("Message-ID", "<cmp-" + campaignId + "-" + Math.abs(contact.email().hashCode()) + "@" + (effectiveFrom.contains("@") ? effectiveFrom.split("@")[1] : "o2i.tech") + ">");
                if (effectiveReplyTo != null && !effectiveReplyTo.isBlank()) helper.setReplyTo(effectiveReplyTo);
                if (inReplyTo != null && !inReplyTo.isBlank()) {
                    String cleanId = inReplyTo.trim();
                    if (!cleanId.startsWith("<")) cleanId = "<" + cleanId;
                    if (!cleanId.endsWith(">")) cleanId = cleanId + ">";
                    message.setHeader("In-Reply-To", cleanId);
                    message.setHeader("References", cleanId);
                }
                for (CampaignAttachment att : emailAttachments) {
                    helper.addAttachment(att.filename(), new ByteArrayResource(att.data()), att.contentType());
                }

                if (activeSmtpConfigured) {
                    activeMailSender.send(message);
                    log.info("Dispatched single email via SMTP ({}) to {}", effectiveFrom, contact.email());
                } else {
                    log.info("SMTP_HOST not set: simulated single dispatch to {}", contact.email());
                }
                sent = 1;
            } catch (Exception ex) {
                lastError = ex.getMessage();
                log.error("Failed to send single email to {}: {}", contact.email(), ex.getMessage());
            }

            String status = (sent == 1) ? "COMPLETED" : "FAILED";
            CampaignState state = new CampaignState(
                    campaignId, tenant,
                    request.campaignName() != null ? request.campaignName() : "Target Outreach",
                    campaignTarget,
                    request.subject() != null ? request.subject() : "Executive Communication",
                    status, 1, sent, sent, 0, 0, (sent == 1 ? 0 : 1), now, Instant.now()
            );
            persistCampaign(state);

            Map<String, Object> responseMap = new HashMap<>();
            responseMap.put("campaignId", campaignId.toString());
            responseMap.put("campaignName", state.campaignName());
            responseMap.put("targetDomain", state.targetDomain());
            responseMap.put("status", status);
            responseMap.put("totalQueued", 1);
            responseMap.put("recipientCount", 1);
            responseMap.put("sent", sent);
            responseMap.put("failed", (sent == 1 ? 0 : 1));
            responseMap.put("dispatchedAt", now.toString());
            if (ccAddresses.length > 0) responseMap.put("cc", ccAddresses);
            if (bccAddresses.length > 0) responseMap.put("bcc", bccAddresses);
            if (lastError != null) responseMap.put("errorDetail", lastError);
            if (!emailAttachments.isEmpty()) {
                responseMap.put("attachments", emailAttachments.stream().map(CampaignAttachment::filename).toList());
            }
            return ResponseEntity.status(HttpStatus.ACCEPTED).body(responseMap);
        }

        // Bulk Path: Asynchronous execution with GoDaddy rate-limiting (25 emails/batch + 60s cooldown)
        CampaignState initialState = new CampaignState(
                campaignId, tenant,
                request.campaignName() != null ? request.campaignName() : "Target Outreach",
                campaignTarget,
                request.subject() != null ? request.subject() : "Executive Communication",
                "SENDING", total, 0, 0, 0, 0, 0, now, null
        );
        persistCampaign(initialState);

        Future<?> taskFuture = executorService.submit(() -> {
            int sent = 0;
            int failed = 0;
            int batchCount = 0;
            for (int i = 0; i < recipients.size(); i++) {
                CampaignState checkCancel = campaigns.get(campaignId);
                if (checkCancel != null && "CANCELLED".equals(checkCancel.status())) {
                    log.info("Campaign {} was CANCELLED by user. Halting dispatch loop at {}/{}", campaignId, sent, total);
                    break;
                }
                if (Thread.currentThread().isInterrupted()) {
                    log.info("Campaign {} worker thread was interrupted. Halting dispatch.", campaignId);
                    break;
                }

                MarketingContactResponse contact = recipients.get(i);
                boolean emailSent = false;
                try {
                    String html = personalizeHtml(request.contentHtml(), contact, request.senderName());
                    String personalizedSubject = personalizeSubject(request.subject() == null ? "" : request.subject(), contact, request.senderName());
                    var message = activeMailSender.createMimeMessage();
                    var helper = new MimeMessageHelper(message, true, "UTF-8");
                    if (effectiveSenderName != null && !effectiveSenderName.isBlank()) {
                        helper.setFrom(effectiveFrom, effectiveSenderName);
                    } else {
                        helper.setFrom(effectiveFrom);
                    }
                    helper.setTo(contact.email());
                    if (ccAddresses.length > 0) {
                        helper.setCc(ccAddresses);
                    }
                    if (bccAddresses.length > 0) {
                        helper.setBcc(bccAddresses);
                    }
                    helper.setSubject(personalizedSubject);
                    String trackedHtml = injectTracking(html, campaignId, contact.email());
                    helper.setText(trackedHtml, true);
                    message.setHeader("Message-ID", "<cmp-" + campaignId + "-" + Math.abs(contact.email().hashCode()) + "@" + (effectiveFrom.contains("@") ? effectiveFrom.split("@")[1] : "o2i.tech") + ">");
                    if (effectiveReplyTo != null && !effectiveReplyTo.isBlank()) helper.setReplyTo(effectiveReplyTo);
                    for (CampaignAttachment att : emailAttachments) {
                        helper.addAttachment(att.filename(), new ByteArrayResource(att.data()), att.contentType());
                    }

                    for (int attempt = 1; attempt <= 2; attempt++) {
                        CampaignState beforeSendCheck = campaigns.get(campaignId);
                        if (beforeSendCheck != null && "CANCELLED".equals(beforeSendCheck.status())) {
                            break;
                        }
                        try {
                            if (activeSmtpConfigured) {
                                activeMailSender.send(message);
                                log.info("Dispatched email ({}/{}) via SMTP ({}) to {}", i + 1, total, effectiveFrom, contact.email());
                            } else {
                                log.info("SMTP_HOST not set: simulated dispatch ({}/{}) to {}", i + 1, total, contact.email());
                            }
                            sent++;
                            emailSent = true;
                            break;
                        } catch (Exception ex) {
                            if (attempt == 1) {
                                log.warn("SMTP attempt 1 failed for {}, retrying in 2s... Reason: {}", contact.email(), ex.getMessage());
                                try { Thread.sleep(2000L); } catch (InterruptedException ignored) {}
                            } else {
                                failed++;
                                log.error("Failed to send email to {}: {}", contact.email(), ex.getMessage());
                            }
                        }
                    }
                } catch (Exception ex) {
                    failed++;
                    log.error("Failed to prepare email for {}: {}", contact.email(), ex.getMessage());
                }

                CampaignState checkAfterSend = campaigns.get(campaignId);
                if (checkAfterSend != null && "CANCELLED".equals(checkAfterSend.status())) {
                    log.info("Campaign {} was CANCELLED by user after contact {}. Stopping.", campaignId, contact.email());
                    break;
                }

                batchCount++;

                // Safe inter-email pacing (1.5s) to avoid GoDaddy socket resets
                if (emailSent && (i + 1) < recipients.size() && batchCount < batchSize) {
                    try {
                        Thread.sleep(1500L);
                    } catch (InterruptedException ie) {
                        Thread.currentThread().interrupt();
                        log.info("Campaign {} pacing sleep interrupted", campaignId);
                        break;
                    }
                }

                // Check again if cancelled during pacing sleep
                CampaignState checkAfterPacing = campaigns.get(campaignId);
                if (checkAfterPacing != null && "CANCELLED".equals(checkAfterPacing.status())) {
                    break;
                }

                // Real-time progress update
                CampaignState progressState = new CampaignState(
                        campaignId, tenant,
                        request.campaignName() != null ? request.campaignName() : "Target Outreach",
                        campaignTarget,
                        request.subject() != null ? request.subject() : "Executive Communication",
                        "SENDING", total, sent, sent, 0, 0, failed, now, null
                );
                persistCampaign(progressState);

                // Rate limiting pause: every 25 emails, pause 60 seconds unless this was the last recipient
                if (batchCount >= batchSize && (i + 1) < recipients.size()) {
                    log.info("GoDaddy rate pacing triggered: {} emails sent in current minute. Cooling down for {} seconds before next batch...",
                            batchCount, pauseSeconds);
                    try {
                        for (int s = 0; s < pauseSeconds; s++) {
                            CampaignState chk = campaigns.get(campaignId);
                            if (chk != null && "CANCELLED".equals(chk.status())) {
                                break;
                            }
                            Thread.sleep(1000L);
                        }
                    } catch (InterruptedException ie) {
                        Thread.currentThread().interrupt();
                        log.warn("Campaign {} email dispatch interrupted during cooldown", campaignId);
                        break;
                    }
                    CampaignState chk = campaigns.get(campaignId);
                    if (chk != null && "CANCELLED".equals(chk.status())) {
                        break;
                    }
                    batchCount = 0; // reset for next batch
                }
            }

            CampaignState finalCheck = campaigns.get(campaignId);
            boolean wasCancelled = finalCheck != null && "CANCELLED".equals(finalCheck.status());
            String finalStatus = wasCancelled
                    ? "CANCELLED"
                    : ((sent == total && total > 0) ? "COMPLETED" : (sent > 0 ? "PARTIAL" : "FAILED"));

            CampaignState finalState = new CampaignState(
                    campaignId, tenant,
                    request.campaignName() != null ? request.campaignName() : "Target Outreach",
                    campaignTarget,
                    request.subject() != null ? request.subject() : "Executive Communication",
                    finalStatus, total, sent, sent, 0, 0, failed, now, Instant.now()
            );
            persistCampaign(finalState);
            runningTasks.remove(campaignId);
            log.info("Campaign {} finished dispatching. Status: {}, Total: {}, Sent: {}, Failed: {}",
                    campaignId, finalStatus, total, sent, failed);
        });

        runningTasks.put(campaignId, taskFuture);

        Map<String, Object> responseMap = new HashMap<>();
        responseMap.put("campaignId", campaignId.toString());
        responseMap.put("campaignName", initialState.campaignName());
        responseMap.put("targetDomain", initialState.targetDomain());
        responseMap.put("status", "SENDING");
        responseMap.put("totalQueued", total);
        responseMap.put("recipientCount", total);
        responseMap.put("sent", 0);
        responseMap.put("batchSize", batchSize);
        responseMap.put("pauseSeconds", pauseSeconds);
        responseMap.put("rateLimitPolicy", "GoDaddy Safe Mode: " + batchSize + " emails/min with " + pauseSeconds + "s pause between batches");
        responseMap.put("dispatchedAt", now.toString());
        if (ccAddresses.length > 0) responseMap.put("cc", ccAddresses);
        if (bccAddresses.length > 0) responseMap.put("bcc", bccAddresses);
        if (!emailAttachments.isEmpty()) {
            responseMap.put("attachments", emailAttachments.stream().map(CampaignAttachment::filename).toList());
        }
        if (mailHost == null || mailHost.isBlank()) {
            responseMap.put("note", "SMTP_HOST not set on server; delivery simulated with rate limiting.");
        }
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(responseMap);
    }

    @GetMapping("/{id}/status")
    public ResponseEntity<?> getStatus(@PathVariable UUID id, JwtAuthenticationToken auth) {
        UUID tenant = tenantId(auth);
        CampaignState state = campaigns.get(id);
        if (state == null) {
            state = campaignRepository.findByCampaignIdAndTenantId(id, tenant).map(this::toState).orElse(null);
        }
        if (state == null || !state.tenantId().equals(tenant)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Campaign not found");
        }

        int opens = state.openedCount();
        int clicks = state.clickedCount();
        try {
            opens = (int) eventRepository.countUniqueRecipientsByCampaignAndEventType(tenant, id, "OPEN");
            clicks = (int) eventRepository.countUniqueRecipientsByCampaignAndEventType(tenant, id, "CLICK");
        } catch (Exception ignored) {}

        Map<String, Object> map = new HashMap<>();
        map.put("campaignId", state.campaignId().toString());
        map.put("campaignName", state.campaignName());
        map.put("status", state.status());
        map.put("targetDomain", state.targetDomain());
        map.put("totalRecipients", state.totalRecipients());
        map.put("sentCount", state.sentCount());
        map.put("deliveredCount", state.deliveredCount());
        map.put("openedCount", opens);
        map.put("clickedCount", clicks);
        map.put("bouncedCount", state.bouncedCount());
        map.put("dispatchedAt", state.dispatchedAt() != null ? state.dispatchedAt().toString() : "");
        map.put("completedAt", state.completedAt() != null ? state.completedAt().toString() : "");
        return ResponseEntity.ok(map);
    }

    @PostMapping("/{id}/cancel")
    public ResponseEntity<?> cancelCampaign(@PathVariable UUID id, JwtAuthenticationToken auth) {
        UUID tenant = tenantId(auth);
        CampaignState state = campaigns.get(id);
        if (state == null) {
            state = campaignRepository.findByCampaignIdAndTenantId(id, tenant).map(this::toState).orElse(null);
        }
        if (state == null || !state.tenantId().equals(tenant)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Campaign not found");
        }
        if (!"SENDING".equals(state.status())) {
            return ResponseEntity.ok(Map.of(
                    "message", "Campaign is not currently running (status: " + state.status() + ")",
                    "status", state.status(),
                    "sentCount", state.sentCount()
            ));
        }

        CampaignState cancelledState = new CampaignState(
                state.campaignId(), state.tenantId(),
                state.campaignName(), state.targetDomain(), state.subject(),
                "CANCELLED", state.totalRecipients(), state.sentCount(),
                state.deliveredCount(), state.openedCount(), state.clickedCount(),
                state.bouncedCount(), state.dispatchedAt(), Instant.now()
        );
        persistCampaign(cancelledState);

        Future<?> future = runningTasks.remove(id);
        if (future != null) {
            future.cancel(true);
        }

        log.info("Campaign {} cancelled by user. Stopped at {}/{} sent.", id, state.sentCount(), state.totalRecipients());
        Map<String, Object> resp = new HashMap<>();
        resp.put("message", "Campaign cancelled successfully. Further email sending stopped.");
        resp.put("status", "CANCELLED");
        resp.put("campaignId", id.toString());
        resp.put("sentCount", state.sentCount());
        resp.put("totalRecipients", state.totalRecipients());
        return ResponseEntity.ok(resp);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteCampaign(@PathVariable UUID id, JwtAuthenticationToken auth) {
        UUID tenant = tenantId(auth);
        CampaignState state = campaigns.get(id);
        if (state == null) {
            state = campaignRepository.findByCampaignIdAndTenantId(id, tenant).map(this::toState).orElse(null);
        }
        if (state == null || !state.tenantId().equals(tenant)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Campaign not found");
        }
        deletedCampaignIds.add(id);
        campaigns.remove(id);
        Future<?> future = runningTasks.remove(id);
        if (future != null) {
            future.cancel(true);
        }
        campaignRepository.findByCampaignIdAndTenantId(id, tenant).ifPresent(campaignRepository::delete);
        log.info("Campaign {} deleted by tenant {}", id, tenant);
    }

    private String injectTracking(String html, UUID campaignId, String recipientEmail) {
        if (html == null) return "";
        String trackingHtml = html;
        if (trackingBaseUrl != null && !trackingBaseUrl.isBlank() && campaignId != null && recipientEmail != null) {
            String encodedEmail = java.util.Base64.getUrlEncoder().withoutPadding().encodeToString(recipientEmail.getBytes(java.nio.charset.StandardCharsets.UTF_8));
            String pixelUrl = trackingBaseUrl.replaceAll("/+$", "") + "/api/public/track/open/" + campaignId + "/" + encodedEmail + ".png";
            String pixelTag = "\n<img src=\"" + pixelUrl + "\" width=\"1\" height=\"1\" alt=\"\" style=\"display:none !important; width:1px; height:1px; border:0; outline:none;\" />";

            String clickPrefix = trackingBaseUrl.replaceAll("/+$", "") + "/api/public/track/click?c=" + campaignId + "&e=" + encodedEmail + "&url=";
            trackingHtml = trackingHtml.replaceAll("href=\"(https?://(?!.*track/click)[^\"]+)\"", "href=\"" + clickPrefix + "$1\"");

            if (trackingHtml.toLowerCase().contains("</body>")) {
                trackingHtml = trackingHtml.replaceFirst("(?i)</body>", pixelTag + "</body>");
            } else {
                trackingHtml = trackingHtml + pixelTag;
            }
        }
        return trackingHtml;
    }

    private boolean isGenericName(String name) {
        if (name == null || name.isBlank()) return true;
        String n = name.trim().toLowerCase();
        return n.equals("mail") || n.equals("contact") || n.equals("mail contact") || n.equals("primary")
                || n.equals("primary contact") || n.equals("admission") || n.equals("admission contact")
                || n.equals("admissions") || n.equals("admissions contact") || n.equals("info") || n.equals("info contact")
                || n.equals("admin") || n.equals("admin contact") || n.equals("office") || n.equals("general");
    }

    private String extractDomainName(String email) {
        if (email == null || !email.contains("@")) return "Team";
        try {
            String domainPart = email.substring(email.indexOf("@") + 1).trim().toLowerCase();
            int dotIdx = domainPart.indexOf(".");
            String name = (dotIdx > 0) ? domainPart.substring(0, dotIdx) : domainPart;
            if (name.isBlank() || name.equals("gmail") || name.equals("yahoo") || name.equals("hotmail") || name.equals("outlook")) {
                return "Team";
            }
            for (String suffix : List.of("school", "academy", "college", "montessori", "institute")) {
                if (name.endsWith(suffix) && name.length() > suffix.length()) {
                    String base = name.substring(0, name.length() - suffix.length());
                    return Character.toUpperCase(base.charAt(0)) + base.substring(1) + " " + Character.toUpperCase(suffix.charAt(0)) + suffix.substring(1);
                }
            }
            return Character.toUpperCase(name.charAt(0)) + (name.length() > 1 ? name.substring(1) : "");
        } catch (Exception e) {
            return "Team";
        }
    }

    private String personalizeHtml(String template, MarketingContactResponse contact, String senderName) {
        if (template == null) return "";
        String rawFirst = (contact.firstName() != null && !contact.firstName().isBlank() && !contact.firstName().equals("—")) ? contact.firstName().trim() : "";
        String rawLast = (contact.lastName() != null && !contact.lastName().isBlank() && !contact.lastName().equals("—")) ? contact.lastName().trim() : "";
        String fullName = (rawFirst + (!rawLast.isBlank() ? " " + rawLast : "")).trim();

        String rawComp = (contact.company() != null && !contact.company().isBlank() && !contact.company().equals("—"))
                ? contact.company().trim()
                : (contact.parentOrganization() != null && !contact.parentOrganization().isBlank() && !contact.parentOrganization().equals("—")
                        ? contact.parentOrganization().trim()
                        : "");

        // Smart auto-fallback: if company name is missing, use contact's personal name only if real, else domain name!
        String comp;
        if (!rawComp.isBlank()) {
            comp = rawComp;
        } else if (!fullName.isBlank() && !isGenericName(fullName)) {
            comp = fullName;
        } else {
            comp = extractDomainName(contact.email());
        }

        String fName = (!rawFirst.isBlank() && !isGenericName(rawFirst)) ? rawFirst : (!rawComp.isBlank() ? rawComp : comp);
        String lName = rawLast;
        String em = (contact.email() != null && !contact.email().isBlank()) ? contact.email().trim() : "";
        String sName = (senderName != null && !senderName.isBlank()) ? senderName.trim() : "Oxygen to Innovation";

        String result = template;
        result = result.replaceAll("(?i)\\{\\{firstName}}", html(fName))
                .replaceAll("(?i)\\{\\{lastName}}", html(lName))
                .replaceAll("(?i)\\{\\{company}}", html(comp))
                .replaceAll("(?i)\\{\\{companyName}}", html(comp))
                .replaceAll("(?i)\\{\\{school}}", html(comp))
                .replaceAll("(?i)\\{\\{schoolName}}", html(comp))
                .replaceAll("(?i)\\{\\{organization}}", html(comp))
                .replaceAll("(?i)\\{\\{org}}", html(comp))
                .replaceAll("(?i)\\{\\{orgName}}", html(comp))
                .replaceAll("(?i)\\{\\{parentOrganization}}", html(comp))
                .replaceAll("(?i)\\{\\{email}}", html(em))
                .replaceAll("(?i)\\{\\{senderName}}", html(sName));
        return result.replaceAll("\\{\\{[a-zA-Z0-9_]+}}", "");
    }

    private String personalizeSubject(String template, MarketingContactResponse contact, String senderName) {
        if (template == null) return "";
        String rawFirst = (contact.firstName() != null && !contact.firstName().isBlank() && !contact.firstName().equals("—")) ? contact.firstName().trim() : "";
        String rawLast = (contact.lastName() != null && !contact.lastName().isBlank() && !contact.lastName().equals("—")) ? contact.lastName().trim() : "";
        String fullName = (rawFirst + (!rawLast.isBlank() ? " " + rawLast : "")).trim();

        String rawComp = (contact.company() != null && !contact.company().isBlank() && !contact.company().equals("—"))
                ? contact.company().trim()
                : (contact.parentOrganization() != null && !contact.parentOrganization().isBlank() && !contact.parentOrganization().equals("—")
                        ? contact.parentOrganization().trim()
                        : "");

        // Smart auto-fallback: if company name is missing, use contact's personal name only if real, else domain name!
        String comp;
        if (!rawComp.isBlank()) {
            comp = rawComp;
        } else if (!fullName.isBlank() && !isGenericName(fullName)) {
            comp = fullName;
        } else {
            comp = extractDomainName(contact.email());
        }

        String fName = (!rawFirst.isBlank() && !isGenericName(rawFirst)) ? rawFirst : (!rawComp.isBlank() ? rawComp : comp);
        String lName = rawLast;
        String em = (contact.email() != null && !contact.email().isBlank()) ? contact.email().trim() : "";
        String sName = (senderName != null && !senderName.isBlank()) ? senderName.trim() : "Oxygen to Innovation";

        String result = template;
        result = result.replaceAll("(?i)\\{\\{firstName}}", fName)
                .replaceAll("(?i)\\{\\{lastName}}", lName)
                .replaceAll("(?i)\\{\\{company}}", comp)
                .replaceAll("(?i)\\{\\{companyName}}", comp)
                .replaceAll("(?i)\\{\\{school}}", comp)
                .replaceAll("(?i)\\{\\{schoolName}}", comp)
                .replaceAll("(?i)\\{\\{organization}}", comp)
                .replaceAll("(?i)\\{\\{org}}", comp)
                .replaceAll("(?i)\\{\\{orgName}}", comp)
                .replaceAll("(?i)\\{\\{parentOrganization}}", comp)
                .replaceAll("(?i)\\{\\{email}}", em)
                .replaceAll("(?i)\\{\\{senderName}}", sName);
        return result.replaceAll("\\{\\{[a-zA-Z0-9_]+}}", "").trim();
    }

    private String html(String value) {
        if (value == null) return "";
        return value.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;").replace("'", "&#39;");
    }

    private UUID tenantId(JwtAuthenticationToken auth) {
        try {
            return UUID.fromString(auth.getToken().getClaimAsString("tenant_id"));
        } catch (RuntimeException exception) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Token has no valid tenant_id claim");
        }
    }
}
