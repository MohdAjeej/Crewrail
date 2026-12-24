package com.example.agentic_ai_platform.marketing.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "mkt_linkedin_campaigns")
public class MarketingLinkedInCampaign {
    @Id
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(nullable = false, length = 200)
    private String name;

    @Column(name = "category_id")
    private UUID categoryId;

    @Column(name = "category_name", length = 120)
    private String categoryName;

    @Column(name = "account_id")
    private UUID accountId;

    @Column(name = "dispatch_mode", nullable = false, length = 30)
    private String dispatchMode = "ASSISTED";

    @Column(name = "value_proposition", columnDefinition = "TEXT")
    private String valueProposition;

    @Column(name = "cta_text", length = 255)
    private String ctaText;

    @Column(nullable = false, length = 30)
    private String status = "ACTIVE";

    @Column(name = "total_items", nullable = false)
    private int totalItems = 0;

    @Column(name = "sent_count", nullable = false)
    private int sentCount = 0;

    @Column(name = "replied_count", nullable = false)
    private int repliedCount = 0;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected MarketingLinkedInCampaign() {}

    public MarketingLinkedInCampaign(UUID id, UUID tenantId, String name) {
        this.id = id != null ? id : UUID.randomUUID();
        this.tenantId = tenantId;
        this.name = name != null ? name.trim() : "LinkedIn Campaign";
        this.createdAt = Instant.now();
        this.updatedAt = this.createdAt;
    }

    public UUID getId() { return id; }
    public UUID getTenantId() { return tenantId; }
    public String getName() { return name; }
    public UUID getCategoryId() { return categoryId; }
    public String getCategoryName() { return categoryName; }
    public UUID getAccountId() { return accountId; }
    public String getDispatchMode() { return dispatchMode; }
    public String getValueProposition() { return valueProposition; }
    public String getCtaText() { return ctaText; }
    public String getStatus() { return status; }
    public int getTotalItems() { return totalItems; }
    public int getSentCount() { return sentCount; }
    public int getRepliedCount() { return repliedCount; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }

    public void setName(String name) { if (name != null && !name.isBlank()) this.name = name.trim(); }
    public void setCategory(UUID id, String name) { this.categoryId = id; this.categoryName = name != null ? name.trim() : ""; }
    public void setAccountId(UUID accountId) { this.accountId = accountId; }
    public void setDispatchMode(String dispatchMode) {
        if (dispatchMode != null && !dispatchMode.isBlank()) this.dispatchMode = dispatchMode.trim().toUpperCase();
    }
    public void setValueProposition(String valueProposition) { this.valueProposition = valueProposition != null ? valueProposition.trim() : ""; }
    public void setCtaText(String ctaText) { this.ctaText = ctaText != null ? ctaText.trim() : ""; }
    public void setStatus(String status) { if (status != null && !status.isBlank()) this.status = status.trim().toUpperCase(); }
    public void setTotalItems(int totalItems) { this.totalItems = Math.max(0, totalItems); }
    public void setSentCount(int sentCount) { this.sentCount = Math.max(0, sentCount); }
    public void setRepliedCount(int repliedCount) { this.repliedCount = Math.max(0, repliedCount); }
    public void touch() { this.updatedAt = Instant.now(); }
}
