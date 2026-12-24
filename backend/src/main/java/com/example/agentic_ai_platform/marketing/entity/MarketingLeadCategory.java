package com.example.agentic_ai_platform.marketing.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "mkt_lead_categories")
public class MarketingLeadCategory {
    @Id
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(nullable = false, length = 20)
    private String color = "#2563EB";

    @Column(length = 255)
    private String description;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected MarketingLeadCategory() {}

    public MarketingLeadCategory(UUID id, UUID tenantId, String name, String color, String description) {
        this.id = id != null ? id : UUID.randomUUID();
        this.tenantId = tenantId;
        this.name = name != null ? name.trim() : "";
        this.color = (color != null && !color.isBlank()) ? color.trim() : "#2563EB";
        this.description = description != null ? description.trim() : "";
        this.createdAt = Instant.now();
    }

    public UUID getId() { return id; }
    public UUID getTenantId() { return tenantId; }
    public String getName() { return name; }
    public String getColor() { return color; }
    public String getDescription() { return description; }
    public Instant getCreatedAt() { return createdAt; }
}
