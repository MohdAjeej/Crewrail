package com.example.agentic_ai_platform.marketing.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "mkt_media_jobs")
public class MarketingMediaJob {
    @Id
    @Column(name = "job_id")
    private UUID jobId;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "job_type", nullable = false, length = 20)
    private String jobType;

    @Column(name = "source_mode", nullable = false, length = 40)
    private String sourceMode;

    @Column(nullable = false, length = 255)
    private String title;

    @Column(nullable = false, length = 32)
    private String status;

    @Column(name = "progress_message", length = 500)
    private String progressMessage;

    @Column(name = "brochure_asset_id")
    private UUID brochureAssetId;

    @Column(name = "video_asset_id")
    private UUID videoAssetId;

    @Column(name = "sources_summary", columnDefinition = "TEXT")
    private String sourcesSummary;

    @Column(name = "error_message", columnDefinition = "TEXT")
    private String errorMessage;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "completed_at")
    private Instant completedAt;

    protected MarketingMediaJob() {}

    public MarketingMediaJob(UUID jobId, UUID tenantId, String jobType, String sourceMode,
                             String title, String status, String progressMessage) {
        this.jobId = jobId != null ? jobId : UUID.randomUUID();
        this.tenantId = tenantId;
        this.jobType = jobType;
        this.sourceMode = sourceMode;
        this.title = title != null && !title.isBlank() ? title : "Auto Marketing Kit";
        this.status = status;
        this.progressMessage = progressMessage;
        this.createdAt = Instant.now();
    }

    public UUID getJobId() { return jobId; }
    public UUID getTenantId() { return tenantId; }
    public String getJobType() { return jobType; }
    public String getSourceMode() { return sourceMode; }
    public String getTitle() { return title; }
    public String getStatus() { return status; }
    public String getProgressMessage() { return progressMessage; }
    public UUID getBrochureAssetId() { return brochureAssetId; }
    public UUID getVideoAssetId() { return videoAssetId; }
    public String getSourcesSummary() { return sourcesSummary; }
    public String getErrorMessage() { return errorMessage; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getCompletedAt() { return completedAt; }

    public void updateProgress(String status, String message) {
        this.status = status;
        this.progressMessage = message;
    }

    public void setSourcesSummary(String sourcesSummary) {
        this.sourcesSummary = sourcesSummary;
    }

    public void setTitle(String title) {
        if (title != null && !title.isBlank()) {
            this.title = title.length() > 250 ? title.substring(0, 250) : title;
        }
    }

    public void markCompleted(UUID brochureAssetId, UUID videoAssetId, String message) {
        this.status = "COMPLETED";
        this.brochureAssetId = brochureAssetId;
        this.videoAssetId = videoAssetId;
        this.progressMessage = message;
        this.completedAt = Instant.now();
    }

    public void markFailed(String errorMessage) {
        this.status = "FAILED";
        this.errorMessage = errorMessage != null && errorMessage.length() > 1500
                ? errorMessage.substring(0, 1500)
                : errorMessage;
        this.progressMessage = "Generation failed";
        this.completedAt = Instant.now();
    }
}
