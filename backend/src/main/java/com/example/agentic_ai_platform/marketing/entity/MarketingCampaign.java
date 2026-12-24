package com.example.agentic_ai_platform.marketing.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "mkt_campaigns")
public class MarketingCampaign {
    @Id
    @Column(name = "campaign_id")
    private UUID campaignId;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "campaign_name", nullable = false, length = 255)
    private String campaignName;

    @Column(name = "target_domain", length = 255)
    private String targetDomain;

    @Column(length = 500)
    private String subject;

    @Column(nullable = false, length = 40)
    private String status;

    @Column(name = "total_recipients", nullable = false)
    private int totalRecipients;

    @Column(name = "sent_count", nullable = false)
    private int sentCount;

    @Column(name = "delivered_count", nullable = false)
    private int deliveredCount;

    @Column(name = "opened_count", nullable = false)
    private int openedCount;

    @Column(name = "clicked_count", nullable = false)
    private int clickedCount;

    @Column(name = "bounced_count", nullable = false)
    private int bouncedCount;

    @Column(name = "dispatched_at", nullable = false)
    private Instant dispatchedAt;

    @Column(name = "completed_at")
    private Instant completedAt;

    protected MarketingCampaign() {}

    public MarketingCampaign(UUID campaignId, UUID tenantId, String campaignName, String targetDomain,
                             String subject, String status, int totalRecipients, int sentCount,
                             int deliveredCount, int openedCount, int clickedCount, int bouncedCount,
                             Instant dispatchedAt, Instant completedAt) {
        this.campaignId = campaignId != null ? campaignId : UUID.randomUUID();
        this.tenantId = tenantId;
        this.campaignName = campaignName != null ? campaignName : "Target Outreach";
        this.targetDomain = targetDomain;
        this.subject = subject;
        this.status = status != null ? status : "SENDING";
        this.totalRecipients = totalRecipients;
        this.sentCount = sentCount;
        this.deliveredCount = deliveredCount;
        this.openedCount = openedCount;
        this.clickedCount = clickedCount;
        this.bouncedCount = bouncedCount;
        this.dispatchedAt = dispatchedAt != null ? dispatchedAt : Instant.now();
        this.completedAt = completedAt;
    }

    public UUID getCampaignId() { return campaignId; }
    public UUID getTenantId() { return tenantId; }
    public String getCampaignName() { return campaignName; }
    public String getTargetDomain() { return targetDomain; }
    public String getSubject() { return subject; }
    public String getStatus() { return status; }
    public int getTotalRecipients() { return totalRecipients; }
    public int getSentCount() { return sentCount; }
    public int getDeliveredCount() { return deliveredCount; }
    public int getOpenedCount() { return openedCount; }
    public int getClickedCount() { return clickedCount; }
    public int getBouncedCount() { return bouncedCount; }
    public Instant getDispatchedAt() { return dispatchedAt; }
    public Instant getCompletedAt() { return completedAt; }
}
