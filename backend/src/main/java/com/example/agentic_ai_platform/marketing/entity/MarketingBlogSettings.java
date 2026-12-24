package com.example.agentic_ai_platform.marketing.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "mkt_blog_settings")
public class MarketingBlogSettings {

    @Id
    @Column(name = "tenant_id")
    private UUID tenantId;

    @Column(name = "auto_pilot_enabled", nullable = false)
    private boolean autoPilotEnabled = false;

    @Column(name = "frequency_hours", nullable = false)
    private int frequencyHours = 24;

    @Column(name = "auto_publish", nullable = false)
    private boolean autoPublish = true;

    @Column(name = "default_tone", nullable = false, length = 30)
    private String defaultTone = "EXECUTIVE";

    @Column(name = "target_channels", nullable = false, length = 200)
    private String targetChannels = "WEBSITE,LINKEDIN,REDDIT,WHATSAPP";

    @Column(name = "website_mode", nullable = false, length = 30)
    private String websiteMode = "BUILTIN_PUBLIC";

    @Column(name = "website_api_url", length = 500)
    private String websiteApiUrl;

    @Column(name = "website_username", length = 160)
    private String websiteUsername;

    @Column(name = "website_secret", length = 500)
    private String websiteSecret;

    @Column(name = "linkedin_access_token", columnDefinition = "TEXT")
    private String linkedinAccessToken;

    @Column(name = "linkedin_author_urn", length = 200)
    private String linkedinAuthorUrn;

    @Column(name = "reddit_client_id", length = 160)
    private String redditClientId;

    @Column(name = "reddit_client_secret", length = 240)
    private String redditClientSecret;

    @Column(name = "reddit_username", length = 120)
    private String redditUsername;

    @Column(name = "reddit_password", length = 240)
    private String redditPassword;

    @Column(name = "reddit_subreddit", length = 120)
    private String redditSubreddit;

    @Column(name = "whatsapp_mode", nullable = false, length = 30)
    private String whatsappMode = "SHARE_LINK";

    @Column(name = "whatsapp_api_url", length = 500)
    private String whatsappApiUrl;

    @Column(name = "whatsapp_token", columnDefinition = "TEXT")
    private String whatsappToken;

    @Column(name = "whatsapp_recipients", columnDefinition = "TEXT")
    private String whatsappRecipients;

    @Column(name = "next_run_at")
    private Instant nextRunAt;

    @Column(name = "last_run_at")
    private Instant lastRunAt;

    @Column(name = "last_run_status", length = 500)
    private String lastRunStatus;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    protected MarketingBlogSettings() {}

    public MarketingBlogSettings(UUID tenantId) {
        this.tenantId = tenantId;
        this.updatedAt = Instant.now();
    }

    public UUID getTenantId() { return tenantId; }
    public void setTenantId(UUID tenantId) { this.tenantId = tenantId; }
    public boolean isAutoPilotEnabled() { return autoPilotEnabled; }
    public void setAutoPilotEnabled(boolean autoPilotEnabled) { this.autoPilotEnabled = autoPilotEnabled; }
    public int getFrequencyHours() { return frequencyHours; }
    public void setFrequencyHours(int frequencyHours) { this.frequencyHours = frequencyHours; }
    public boolean isAutoPublish() { return autoPublish; }
    public void setAutoPublish(boolean autoPublish) { this.autoPublish = autoPublish; }
    public String getDefaultTone() { return defaultTone; }
    public void setDefaultTone(String defaultTone) { this.defaultTone = defaultTone; }
    public String getTargetChannels() { return targetChannels; }
    public void setTargetChannels(String targetChannels) { this.targetChannels = targetChannels; }
    public String getWebsiteMode() { return websiteMode; }
    public void setWebsiteMode(String websiteMode) { this.websiteMode = websiteMode; }
    public String getWebsiteApiUrl() { return websiteApiUrl; }
    public void setWebsiteApiUrl(String websiteApiUrl) { this.websiteApiUrl = websiteApiUrl; }
    public String getWebsiteUsername() { return websiteUsername; }
    public void setWebsiteUsername(String websiteUsername) { this.websiteUsername = websiteUsername; }
    public String getWebsiteSecret() { return websiteSecret; }
    public void setWebsiteSecret(String websiteSecret) { this.websiteSecret = websiteSecret; }
    public String getLinkedinAccessToken() { return linkedinAccessToken; }
    public void setLinkedinAccessToken(String linkedinAccessToken) { this.linkedinAccessToken = linkedinAccessToken; }
    public String getLinkedinAuthorUrn() { return linkedinAuthorUrn; }
    public void setLinkedinAuthorUrn(String linkedinAuthorUrn) { this.linkedinAuthorUrn = linkedinAuthorUrn; }
    public String getRedditClientId() { return redditClientId; }
    public void setRedditClientId(String redditClientId) { this.redditClientId = redditClientId; }
    public String getRedditClientSecret() { return redditClientSecret; }
    public void setRedditClientSecret(String redditClientSecret) { this.redditClientSecret = redditClientSecret; }
    public String getRedditUsername() { return redditUsername; }
    public void setRedditUsername(String redditUsername) { this.redditUsername = redditUsername; }
    public String getRedditPassword() { return redditPassword; }
    public void setRedditPassword(String redditPassword) { this.redditPassword = redditPassword; }
    public String getRedditSubreddit() { return redditSubreddit; }
    public void setRedditSubreddit(String redditSubreddit) { this.redditSubreddit = redditSubreddit; }
    public String getWhatsappMode() { return whatsappMode; }
    public void setWhatsappMode(String whatsappMode) { this.whatsappMode = whatsappMode; }
    public String getWhatsappApiUrl() { return whatsappApiUrl; }
    public void setWhatsappApiUrl(String whatsappApiUrl) { this.whatsappApiUrl = whatsappApiUrl; }
    public String getWhatsappToken() { return whatsappToken; }
    public void setWhatsappToken(String whatsappToken) { this.whatsappToken = whatsappToken; }
    public String getWhatsappRecipients() { return whatsappRecipients; }
    public void setWhatsappRecipients(String whatsappRecipients) { this.whatsappRecipients = whatsappRecipients; }
    public Instant getNextRunAt() { return nextRunAt; }
    public void setNextRunAt(Instant nextRunAt) { this.nextRunAt = nextRunAt; }
    public Instant getLastRunAt() { return lastRunAt; }
    public void setLastRunAt(Instant lastRunAt) { this.lastRunAt = lastRunAt; }
    public String getLastRunStatus() { return lastRunStatus; }
    public void setLastRunStatus(String lastRunStatus) { this.lastRunStatus = lastRunStatus; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
