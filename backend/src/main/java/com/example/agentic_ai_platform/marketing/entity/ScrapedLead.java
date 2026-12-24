package com.example.agentic_ai_platform.marketing.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "mkt_scraped_leads")
public class ScrapedLead {

    @Id
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "external_key", nullable = false, length = 255)
    private String externalKey;

    @Column(nullable = false, length = 80)
    private String source;

    @Column(name = "source_url", length = 700)
    private String sourceUrl;

    @Column(name = "author_name", length = 180)
    private String authorName;

    @Column(name = "author_profile_url", length = 500)
    private String authorProfileUrl;

    @Column(name = "contact_email", length = 255)
    private String contactEmail;

    @Column(name = "contact_phone", length = 60)
    private String contactPhone;

    @Column(nullable = false, length = 320)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String snippet;

    @Column(name = "outreach_draft", columnDefinition = "TEXT")
    private String outreachDraft;

    @Column(length = 120)
    private String city;

    @Column(name = "bhk_type", nullable = false, length = 40)
    private String bhkType = "OTHER";

    @Column(name = "intent_type", nullable = false, length = 40)
    private String intentType = "RENT";

    @Column(length = 80)
    private String budget;

    @Column(name = "urgency_score", nullable = false)
    private int urgencyScore = 60;

    @Column(nullable = false, length = 20)
    private String status = "WARM";

    @Column(name = "saved_to_crm", nullable = false)
    private boolean savedToCrm = false;

    @Column(name = "crm_lead_id")
    private UUID crmLeadId;

    @Column(name = "posted_at")
    private Instant postedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    protected ScrapedLead() {}

    public ScrapedLead(UUID id, UUID tenantId, String externalKey, String source, String title) {
        this.id = id != null ? id : UUID.randomUUID();
        this.tenantId = tenantId;
        this.externalKey = trimMax(externalKey, 255);
        this.source = trimMax(source, 80);
        this.title = trimMax(title, 320);
        this.createdAt = Instant.now();
    }

    public UUID getId() { return id; }
    public UUID getTenantId() { return tenantId; }
    public String getExternalKey() { return externalKey; }
    public String getSource() { return source; }
    public String getSourceUrl() { return sourceUrl; }
    public String getAuthorName() { return authorName; }
    public String getAuthorProfileUrl() { return authorProfileUrl; }
    public String getContactEmail() { return contactEmail; }
    public String getContactPhone() { return contactPhone; }
    public String getTitle() { return title; }
    public String getSnippet() { return snippet; }
    public String getOutreachDraft() { return outreachDraft; }
    public String getCity() { return city; }
    public String getBhkType() { return bhkType; }
    public String getIntentType() { return intentType; }
    public String getBudget() { return budget; }
    public int getUrgencyScore() { return urgencyScore; }
    public String getStatus() { return status; }
    public boolean isSavedToCrm() { return savedToCrm; }
    public UUID getCrmLeadId() { return crmLeadId; }
    public Instant getPostedAt() { return postedAt; }
    public Instant getCreatedAt() { return createdAt; }

    public void setSourceUrl(String sourceUrl) { this.sourceUrl = trimMax(sourceUrl, 700); }
    public void setAuthorName(String authorName) { this.authorName = trimMax(authorName, 180); }
    public void setAuthorProfileUrl(String authorProfileUrl) { this.authorProfileUrl = trimMax(authorProfileUrl, 500); }
    public void setContactEmail(String contactEmail) { this.contactEmail = trimMax(contactEmail, 255); }
    public void setContactPhone(String contactPhone) { this.contactPhone = trimMax(contactPhone, 60); }
    public void setSnippet(String snippet) { this.snippet = snippet; }
    public void setOutreachDraft(String outreachDraft) { this.outreachDraft = outreachDraft; }
    public void setCity(String city) { this.city = trimMax(city, 120); }
    public void setBhkType(String bhkType) { this.bhkType = trimMax(bhkType, 40); }
    public void setIntentType(String intentType) { this.intentType = trimMax(intentType, 40); }
    public void setBudget(String budget) { this.budget = trimMax(budget, 80); }
    public void setUrgencyScore(int urgencyScore) { this.urgencyScore = Math.max(0, Math.min(100, urgencyScore)); }
    public void setStatus(String status) { this.status = trimMax(status, 20); }
    public void setSavedToCrm(boolean savedToCrm) { this.savedToCrm = savedToCrm; }
    public void setCrmLeadId(UUID crmLeadId) { this.crmLeadId = crmLeadId; }
    public void setPostedAt(Instant postedAt) { this.postedAt = postedAt; }

    private static String trimMax(String s, int max) {
        if (s == null) return "";
        String t = s.trim();
        return t.length() <= max ? t : t.substring(0, max);
    }
}
