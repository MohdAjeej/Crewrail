package com.example.agentic_ai_platform.marketing.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "mkt_email_templates")
public class MarketingEmailTemplate {
    @Id
    private UUID id;

    @Column(name = "tenant_id")
    private UUID tenantId;

    @Column(nullable = false, length = 255)
    private String name;

    @Column(nullable = false, length = 500)
    private String subject = "";

    @Column(name = "content_html", nullable = false, columnDefinition = "LONGTEXT")
    private String contentHtml;

    @Column(name = "content_text", columnDefinition = "LONGTEXT")
    private String contentText;

    @Column(length = 160)
    private String industry;

    @Column(length = 80)
    private String tone;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected MarketingEmailTemplate() {}

    public MarketingEmailTemplate(UUID id, UUID tenantId, String name, String subject,
                                  String contentHtml, String contentText,
                                  String industry, String tone, Instant createdAt) {
        this.id = id != null ? id : UUID.randomUUID();
        this.tenantId = tenantId;
        this.name = name;
        this.subject = subject != null ? subject : "";
        this.contentHtml = contentHtml != null ? contentHtml : "";
        this.contentText = contentText != null ? contentText : "";
        this.industry = industry != null ? industry : "All";
        this.tone = tone != null ? tone : "PROFESSIONAL";
        this.createdAt = createdAt != null ? createdAt : Instant.now();
    }

    public UUID getId() { return id; }
    public UUID getTenantId() { return tenantId; }
    public String getName() { return name; }
    public String getSubject() { return subject; }
    public String getContentHtml() { return contentHtml; }
    public String getContentText() { return contentText; }
    public String getIndustry() { return industry; }
    public String getTone() { return tone; }
    public Instant getCreatedAt() { return createdAt; }
}
