package com.example.agentic_ai_platform.marketing.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "mkt_linkedin_messages")
public class MarketingLinkedInMessage {
    @Id
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "campaign_id", nullable = false)
    private UUID campaignId;

    @Column(name = "lead_id")
    private UUID leadId;

    @Column(name = "lead_name", nullable = false, length = 160)
    private String leadName;

    @Column(length = 180)
    private String company;

    @Column(length = 140)
    private String designation;

    @Column(length = 180)
    private String interest;

    @Column(name = "linkedin_url", length = 500)
    private String linkedinUrl;

    @Column(name = "connection_note", columnDefinition = "TEXT")
    private String connectionNote;

    @Column(name = "dm_message", nullable = false, columnDefinition = "TEXT")
    private String dmMessage;

    @Column(name = "follow_up_message", columnDefinition = "TEXT")
    private String followUpMessage;

    @Column(name = "active_step", nullable = false, length = 30)
    private String activeStep = "DM_1";

    @Column(nullable = false, length = 30)
    private String status = "QUEUED";

    @Column(name = "external_chat_id", length = 180)
    private String externalChatId;

    @Column(name = "reply_text", columnDefinition = "TEXT")
    private String replyText;

    @Column(name = "reply_sentiment", length = 40)
    private String replySentiment;

    @Column(name = "error_message", length = 500)
    private String errorMessage;

    @Column(name = "sent_at")
    private Instant sentAt;

    @Column(name = "replied_at")
    private Instant repliedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected MarketingLinkedInMessage() {}

    public MarketingLinkedInMessage(UUID id, UUID tenantId, UUID campaignId, UUID leadId, String leadName) {
        this.id = id != null ? id : UUID.randomUUID();
        this.tenantId = tenantId;
        this.campaignId = campaignId;
        this.leadId = leadId;
        this.leadName = (leadName != null && !leadName.isBlank()) ? trimMax(leadName, 160) : "Prospect";
        this.dmMessage = "";
        this.createdAt = Instant.now();
        this.updatedAt = this.createdAt;
    }

    public UUID getId() { return id; }
    public UUID getTenantId() { return tenantId; }
    public UUID getCampaignId() { return campaignId; }
    public UUID getLeadId() { return leadId; }
    public String getLeadName() { return leadName; }
    public String getCompany() { return company; }
    public String getDesignation() { return designation; }
    public String getInterest() { return interest; }
    public String getLinkedinUrl() { return linkedinUrl; }
    public String getConnectionNote() { return connectionNote; }
    public String getDmMessage() { return dmMessage; }
    public String getFollowUpMessage() { return followUpMessage; }
    public String getActiveStep() { return activeStep; }
    public String getStatus() { return status; }
    public String getExternalChatId() { return externalChatId; }
    public String getReplyText() { return replyText; }
    public String getReplySentiment() { return replySentiment; }
    public String getErrorMessage() { return errorMessage; }
    public Instant getSentAt() { return sentAt; }
    public Instant getRepliedAt() { return repliedAt; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }

    public void setCompany(String company) { this.company = trimMax(company, 180); }
    public void setDesignation(String designation) { this.designation = trimMax(designation, 140); }
    public void setInterest(String interest) { this.interest = trimMax(interest, 180); }
    public void setLinkedinUrl(String linkedinUrl) { this.linkedinUrl = trimMax(linkedinUrl, 500); }
    public void setConnectionNote(String connectionNote) { this.connectionNote = connectionNote != null ? connectionNote.trim() : ""; }
    public void setDmMessage(String dmMessage) { this.dmMessage = dmMessage != null ? dmMessage.trim() : ""; }
    public void setFollowUpMessage(String followUpMessage) { this.followUpMessage = followUpMessage != null ? followUpMessage.trim() : ""; }
    public void setActiveStep(String activeStep) { if (activeStep != null && !activeStep.isBlank()) this.activeStep = trimMax(activeStep.toUpperCase(), 30); }
    public void setStatus(String status) { if (status != null && !status.isBlank()) this.status = trimMax(status.toUpperCase(), 30); }
    public void setExternalChatId(String externalChatId) { this.externalChatId = trimMax(externalChatId, 180); }
    public void setReplyText(String replyText) { this.replyText = replyText != null ? replyText.trim() : ""; }
    public void setReplySentiment(String replySentiment) { this.replySentiment = trimMax(replySentiment != null ? replySentiment.toUpperCase() : "", 40); }
    public void setErrorMessage(String errorMessage) { this.errorMessage = trimMax(errorMessage, 500); }
    public void setSentAt(Instant sentAt) { this.sentAt = sentAt; }
    public void setRepliedAt(Instant repliedAt) { this.repliedAt = repliedAt; }
    public void touch() { this.updatedAt = Instant.now(); }

    private static String trimMax(String s, int max) {
        if (s == null) return "";
        String t = s.trim();
        return t.length() <= max ? t : t.substring(0, max);
    }
}
