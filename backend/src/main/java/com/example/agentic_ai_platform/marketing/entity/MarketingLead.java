package com.example.agentic_ai_platform.marketing.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "mkt_leads")
public class MarketingLead {
    @Id
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(nullable = false, length = 160)
    private String name;

    @Column(length = 180)
    private String company;

    @Column(length = 140)
    private String designation;

    @Column(length = 255)
    private String email;

    @Column(length = 60)
    private String phone;

    @Column(name = "linkedin_url", length = 500)
    private String linkedinUrl;

    @Column(name = "category_id")
    private UUID categoryId;

    @Column(name = "category_name", length = 120)
    private String categoryName;

    @Column(length = 180)
    private String interest;

    @Column(name = "reference_channel_id")
    private UUID referenceChannelId;

    @Column(name = "reference_channel_name", length = 120)
    private String referenceChannelName;

    @Column(name = "referrer_name", length = 180)
    private String referrerName;

    @Column(nullable = false, length = 20)
    private String status = "WARM";

    @Column(nullable = false, length = 40)
    private String pipeline = "INITIAL_CONTACT";

    @Column(nullable = false)
    private int score = 60;

    @Column(name = "deal_value", length = 60)
    private String dealValue;

    @Column(name = "next_follow_up")
    private LocalDate nextFollowUp;

    @Column(name = "assigned_to", length = 140)
    private String assignedTo;

    @Column(columnDefinition = "TEXT")
    private String notes;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected MarketingLead() {}

    public MarketingLead(UUID id, UUID tenantId, String name) {
        this.id = id != null ? id : UUID.randomUUID();
        this.tenantId = tenantId;
        this.name = trimMax(name, 160);
        this.createdAt = Instant.now();
        this.updatedAt = this.createdAt;
    }

    public UUID getId() { return id; }
    public UUID getTenantId() { return tenantId; }
    public String getName() { return name; }
    public String getCompany() { return company; }
    public String getDesignation() { return designation; }
    public String getEmail() { return email; }
    public String getPhone() { return phone; }
    public String getLinkedinUrl() { return linkedinUrl; }
    public UUID getCategoryId() { return categoryId; }
    public String getCategoryName() { return categoryName; }
    public String getInterest() { return interest; }
    public UUID getReferenceChannelId() { return referenceChannelId; }
    public String getReferenceChannelName() { return referenceChannelName; }
    public String getReferrerName() { return referrerName; }
    public String getStatus() { return status; }
    public String getPipeline() { return pipeline; }
    public int getScore() { return score; }
    public String getDealValue() { return dealValue; }
    public LocalDate getNextFollowUp() { return nextFollowUp; }
    public String getAssignedTo() { return assignedTo; }
    public String getNotes() { return notes; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }

    public void setName(String name) { if (name != null && !name.isBlank()) this.name = trimMax(name, 160); }
    public void setCompany(String company) { this.company = trimMax(company, 180); }
    public void setDesignation(String designation) { this.designation = trimMax(designation, 140); }
    public void setEmail(String email) { this.email = trimMax(email, 255); }
    public void setPhone(String phone) { this.phone = trimMax(phone, 60); }
    public void setLinkedinUrl(String linkedinUrl) { this.linkedinUrl = trimMax(linkedinUrl, 500); }
    public void setCategory(UUID id, String name) { this.categoryId = id; this.categoryName = trimMax(name, 120); }
    public void setInterest(String interest) { this.interest = trimMax(interest, 180); }
    public void setReferenceChannel(UUID id, String name) { this.referenceChannelId = id; this.referenceChannelName = trimMax(name, 120); }
    public void setReferrerName(String referrerName) { this.referrerName = trimMax(referrerName, 180); }
    public void setStatus(String status) { if (status != null && !status.isBlank()) this.status = trimMax(status.toUpperCase(), 20); }
    public void setPipeline(String pipeline) { if (pipeline != null && !pipeline.isBlank()) this.pipeline = trimMax(pipeline.toUpperCase(), 40); }
    public void setScore(int score) { this.score = Math.max(0, Math.min(100, score)); }
    public void setDealValue(String dealValue) { this.dealValue = trimMax(dealValue, 60); }
    public void setNextFollowUp(LocalDate nextFollowUp) { this.nextFollowUp = nextFollowUp; }
    public void setAssignedTo(String assignedTo) { this.assignedTo = trimMax(assignedTo, 140); }
    public void setNotes(String notes) { this.notes = notes != null ? notes.trim() : ""; }
    public void touch() { this.updatedAt = Instant.now(); }

    private static String trimMax(String s, int max) {
        if (s == null) return "";
        String t = s.trim();
        return t.length() <= max ? t : t.substring(0, max);
    }
}
