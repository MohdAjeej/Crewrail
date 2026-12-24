package com.example.agentic_ai_platform.marketing.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "mkt_tenant_mail_settings")
public class TenantMailSettings {

    @Id
    @Column(name = "tenant_id")
    private UUID tenantId;

    @Column(name = "smtp_host", length = 255)
    private String smtpHost;

    @Column(name = "smtp_port")
    private Integer smtpPort;

    @Column(name = "smtp_username", length = 320)
    private String smtpUsername;

    @Column(name = "smtp_password", length = 500)
    private String smtpPassword;

    @Column(name = "smtp_ssl", nullable = false)
    private boolean smtpSsl = true;

    @Column(name = "smtp_starttls", nullable = false)
    private boolean smtpStarttls = false;

    @Column(name = "smtp_auth", nullable = false)
    private boolean smtpAuth = true;

    @Column(name = "from_email", length = 320)
    private String fromEmail;

    @Column(name = "from_name", length = 160)
    private String fromName;

    @Column(name = "reply_to_email", length = 320)
    private String replyToEmail;

    @Column(name = "imap_host", length = 255)
    private String imapHost;

    @Column(name = "imap_port")
    private Integer imapPort;

    @Column(name = "imap_username", length = 320)
    private String imapUsername;

    @Column(name = "imap_password", length = 500)
    private String imapPassword;

    @Column(name = "imap_enabled", nullable = false)
    private boolean imapEnabled = true;

    @Column(name = "chatbot_api_url", length = 500)
    private String chatbotApiUrl;

    @Column(name = "chatbot_api_token", length = 500)
    private String chatbotApiToken;

    @Column(name = "groq_api_key", length = 500)
    private String groqApiKey;

    @Column(name = "groq_model", length = 120)
    private String groqModel;

    @Column(name = "gemini_api_key", length = 500)
    private String geminiApiKey;

    @Column(name = "serpapi_api_key", length = 500)
    private String serpApiKey;

    @Column(name = "serpapi_gl", length = 16)
    private String serpApiGl;

    @Column(name = "serpapi_hl", length = 16)
    private String serpApiHl;

    @Column(name = "public_base_url", length = 500)
    private String publicBaseUrl;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    protected TenantMailSettings() {}

    public TenantMailSettings(UUID tenantId) {
        this.tenantId = tenantId;
        this.updatedAt = Instant.now();
    }

    public UUID getTenantId() { return tenantId; }
    public String getSmtpHost() { return smtpHost; }
    public Integer getSmtpPort() { return smtpPort; }
    public String getSmtpUsername() { return smtpUsername; }
    public String getSmtpPassword() { return smtpPassword; }
    public boolean isSmtpSsl() { return smtpSsl; }
    public boolean isSmtpStarttls() { return smtpStarttls; }
    public boolean isSmtpAuth() { return smtpAuth; }
    public String getFromEmail() { return fromEmail; }
    public String getFromName() { return fromName; }
    public String getReplyToEmail() { return replyToEmail; }
    public String getImapHost() { return imapHost; }
    public Integer getImapPort() { return imapPort; }
    public String getImapUsername() { return imapUsername; }
    public String getImapPassword() { return imapPassword; }
    public boolean isImapEnabled() { return imapEnabled; }
    public String getChatbotApiUrl() { return chatbotApiUrl; }
    public String getChatbotApiToken() { return chatbotApiToken; }
    public String getGroqApiKey() { return groqApiKey; }
    public String getGroqModel() { return groqModel; }
    public String getGeminiApiKey() { return geminiApiKey; }
    public String getSerpApiKey() { return serpApiKey; }
    public String getSerpApiGl() { return serpApiGl; }
    public String getSerpApiHl() { return serpApiHl; }
    public String getPublicBaseUrl() { return publicBaseUrl; }
    public Instant getUpdatedAt() { return updatedAt; }

    public void setSmtpHost(String smtpHost) { this.smtpHost = smtpHost; }
    public void setSmtpPort(Integer smtpPort) { this.smtpPort = smtpPort; }
    public void setSmtpUsername(String smtpUsername) { this.smtpUsername = smtpUsername; }
    public void setSmtpPassword(String smtpPassword) { this.smtpPassword = smtpPassword; }
    public void setSmtpSsl(boolean smtpSsl) { this.smtpSsl = smtpSsl; }
    public void setSmtpStarttls(boolean smtpStarttls) { this.smtpStarttls = smtpStarttls; }
    public void setSmtpAuth(boolean smtpAuth) { this.smtpAuth = smtpAuth; }
    public void setFromEmail(String fromEmail) { this.fromEmail = fromEmail; }
    public void setFromName(String fromName) { this.fromName = fromName; }
    public void setReplyToEmail(String replyToEmail) { this.replyToEmail = replyToEmail; }
    public void setImapHost(String imapHost) { this.imapHost = imapHost; }
    public void setImapPort(Integer imapPort) { this.imapPort = imapPort; }
    public void setImapUsername(String imapUsername) { this.imapUsername = imapUsername; }
    public void setImapPassword(String imapPassword) { this.imapPassword = imapPassword; }
    public void setImapEnabled(boolean imapEnabled) { this.imapEnabled = imapEnabled; }
    public void setChatbotApiUrl(String chatbotApiUrl) { this.chatbotApiUrl = chatbotApiUrl; }
    public void setChatbotApiToken(String chatbotApiToken) { this.chatbotApiToken = chatbotApiToken; }
    public void setGroqApiKey(String groqApiKey) { this.groqApiKey = groqApiKey; }
    public void setGroqModel(String groqModel) { this.groqModel = groqModel; }
    public void setGeminiApiKey(String geminiApiKey) { this.geminiApiKey = geminiApiKey; }
    public void setSerpApiKey(String serpApiKey) { this.serpApiKey = serpApiKey; }
    public void setSerpApiGl(String serpApiGl) { this.serpApiGl = serpApiGl; }
    public void setSerpApiHl(String serpApiHl) { this.serpApiHl = serpApiHl; }
    public void setPublicBaseUrl(String publicBaseUrl) { this.publicBaseUrl = publicBaseUrl; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
