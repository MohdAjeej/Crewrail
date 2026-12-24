package com.example.agentic_ai_platform.marketing.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "mkt_linkedin_accounts")
public class MarketingLinkedInAccount {
    @Id
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "account_name", nullable = false, length = 160)
    private String accountName;

    @Column(name = "profile_url", length = 500)
    private String profileUrl;

    @Column(nullable = false, length = 30)
    private String mode = "ASSISTED";

    @Column(name = "external_account_id", length = 180)
    private String externalAccountId;

    @Column(name = "daily_dm_limit", nullable = false)
    private int dailyDmLimit = 25;

    @Column(name = "daily_connect_limit", nullable = false)
    private int dailyConnectLimit = 15;

    @Column(name = "sent_today", nullable = false)
    private int sentToday = 0;

    @Column(name = "last_reset_date")
    private LocalDate lastResetDate;

    @Column(nullable = false, length = 30)
    private String status = "ACTIVE";

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected MarketingLinkedInAccount() {}

    public MarketingLinkedInAccount(UUID id, UUID tenantId, String accountName) {
        this.id = id != null ? id : UUID.randomUUID();
        this.tenantId = tenantId;
        this.accountName = accountName != null ? accountName.trim() : "Primary LinkedIn";
        this.lastResetDate = LocalDate.now();
        this.createdAt = Instant.now();
        this.updatedAt = this.createdAt;
    }

    public UUID getId() { return id; }
    public UUID getTenantId() { return tenantId; }
    public String getAccountName() { return accountName; }
    public String getProfileUrl() { return profileUrl; }
    public String getMode() { return mode; }
    public String getExternalAccountId() { return externalAccountId; }
    public int getDailyDmLimit() { return dailyDmLimit; }
    public int getDailyConnectLimit() { return dailyConnectLimit; }
    public int getSentToday() { return sentToday; }
    public LocalDate getLastResetDate() { return lastResetDate; }
    public String getStatus() { return status; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }

    public void setAccountName(String accountName) {
        if (accountName != null && !accountName.isBlank()) this.accountName = accountName.trim();
    }
    public void setProfileUrl(String profileUrl) { this.profileUrl = profileUrl != null ? profileUrl.trim() : ""; }
    public void setMode(String mode) {
        if (mode != null && !mode.isBlank()) this.mode = mode.trim().toUpperCase();
    }
    public void setExternalAccountId(String externalAccountId) {
        this.externalAccountId = externalAccountId != null ? externalAccountId.trim() : "";
    }
    public void setDailyDmLimit(int dailyDmLimit) { this.dailyDmLimit = Math.max(1, Math.min(200, dailyDmLimit)); }
    public void setDailyConnectLimit(int dailyConnectLimit) { this.dailyConnectLimit = Math.max(1, Math.min(100, dailyConnectLimit)); }
    public void setSentToday(int sentToday) { this.sentToday = Math.max(0, sentToday); }
    public void setLastResetDate(LocalDate lastResetDate) { this.lastResetDate = lastResetDate; }
    public void setStatus(String status) {
        if (status != null && !status.isBlank()) this.status = status.trim().toUpperCase();
    }
    public void touch() { this.updatedAt = Instant.now(); }

    public void resetCounterIfNewDay() {
        LocalDate today = LocalDate.now();
        if (this.lastResetDate == null || !this.lastResetDate.equals(today)) {
            this.sentToday = 0;
            this.lastResetDate = today;
        }
    }
}
