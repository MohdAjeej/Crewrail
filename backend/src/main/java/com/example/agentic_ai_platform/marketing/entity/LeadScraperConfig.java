package com.example.agentic_ai_platform.marketing.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "mkt_scraper_configs")
public class LeadScraperConfig {

    @Id
    @Column(name = "tenant_id")
    private UUID tenantId;

    @Column(nullable = false)
    private boolean enabled = false;

    @Column(nullable = false, length = 120)
    private String city = "Toronto, Canada";

    @Column(name = "bhk_types", nullable = false, length = 180)
    private String bhkTypes = "1BHK,2BHK,3BHK";

    @Column(name = "intent_type", nullable = false, length = 40)
    private String intentType = "ALL";

    @Column(length = 500)
    private String subreddits = "TorontoRealEstate,RealEstateCanada,PersonalFinanceCanada,TorontoRenting,askTO,MortgagesCanada";

    @Column(name = "custom_keywords", length = 500)
    private String customKeywords = "condo,townhouse,detached,first time buyer,apartment,Downtown Toronto,North York,Mississauga";

    @Column(name = "auto_save_to_crm", nullable = false)
    private boolean autoSaveToCrm = true;

    @Column(name = "last_run_at")
    private Instant lastRunAt;

    @Column(name = "last_run_summary", length = 500)
    private String lastRunSummary;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    protected LeadScraperConfig() {}

    public LeadScraperConfig(UUID tenantId) {
        this.tenantId = tenantId;
        this.updatedAt = Instant.now();
    }

    public UUID getTenantId() { return tenantId; }
    public boolean isEnabled() { return enabled; }
    public String getCity() { return city; }
    public String getBhkTypes() { return bhkTypes; }
    public String getIntentType() { return intentType; }
    public String getSubreddits() { return subreddits; }
    public String getCustomKeywords() { return customKeywords; }
    public boolean isAutoSaveToCrm() { return autoSaveToCrm; }
    public Instant getLastRunAt() { return lastRunAt; }
    public String getLastRunSummary() { return lastRunSummary; }
    public Instant getUpdatedAt() { return updatedAt; }

    public void setEnabled(boolean enabled) { this.enabled = enabled; }
    public void setCity(String city) { this.city = city; }
    public void setBhkTypes(String bhkTypes) { this.bhkTypes = bhkTypes; }
    public void setIntentType(String intentType) { this.intentType = intentType; }
    public void setSubreddits(String subreddits) { this.subreddits = subreddits; }
    public void setCustomKeywords(String customKeywords) { this.customKeywords = customKeywords; }
    public void setAutoSaveToCrm(boolean autoSaveToCrm) { this.autoSaveToCrm = autoSaveToCrm; }
    public void setLastRunAt(Instant lastRunAt) { this.lastRunAt = lastRunAt; }
    public void setLastRunSummary(String lastRunSummary) { this.lastRunSummary = lastRunSummary; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
