package com.example.agentic_ai_platform.marketing.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "mkt_lead_interactions")
public class MarketingLeadInteraction {
    @Id
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "lead_id", nullable = false)
    private UUID leadId;

    @Column(name = "interaction_type", nullable = false, length = 40)
    private String interactionType;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String note;

    @Column(name = "logged_by", length = 140)
    private String loggedBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected MarketingLeadInteraction() {}

    public MarketingLeadInteraction(UUID id, UUID tenantId, UUID leadId, String interactionType, String note, String loggedBy) {
        this.id = id != null ? id : UUID.randomUUID();
        this.tenantId = tenantId;
        this.leadId = leadId;
        this.interactionType = (interactionType != null && !interactionType.isBlank()) ? interactionType.trim() : "Note";
        this.note = note != null ? note.trim() : "";
        this.loggedBy = (loggedBy != null && !loggedBy.isBlank()) ? loggedBy.trim() : "Team";
        this.createdAt = Instant.now();
    }

    public UUID getId() { return id; }
    public UUID getTenantId() { return tenantId; }
    public UUID getLeadId() { return leadId; }
    public String getInteractionType() { return interactionType; }
    public String getNote() { return note; }
    public String getLoggedBy() { return loggedBy; }
    public Instant getCreatedAt() { return createdAt; }
}
