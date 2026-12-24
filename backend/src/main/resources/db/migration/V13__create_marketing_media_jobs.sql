CREATE TABLE IF NOT EXISTS mkt_media_jobs (
    job_id BINARY(16) NOT NULL PRIMARY KEY,
    tenant_id BINARY(16) NOT NULL,
    job_type VARCHAR(20) NOT NULL,
    source_mode VARCHAR(40) NOT NULL,
    title VARCHAR(255) NOT NULL,
    status VARCHAR(32) NOT NULL,
    progress_message VARCHAR(500) NULL,
    brochure_asset_id BINARY(16) NULL,
    video_asset_id BINARY(16) NULL,
    sources_summary TEXT NULL,
    error_message TEXT NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    completed_at TIMESTAMP(6) NULL,
    INDEX idx_media_jobs_tenant_created (tenant_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
