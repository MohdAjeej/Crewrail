ALTER TABLE mkt_leads
    ADD COLUMN linkedin_url VARCHAR(500) NULL AFTER phone;

CREATE TABLE IF NOT EXISTS mkt_linkedin_accounts (
    id BINARY(16) NOT NULL PRIMARY KEY,
    tenant_id BINARY(16) NOT NULL,
    account_name VARCHAR(160) NOT NULL,
    profile_url VARCHAR(500) NULL,
    mode VARCHAR(30) NOT NULL DEFAULT 'ASSISTED',
    external_account_id VARCHAR(180) NULL,
    daily_dm_limit INT NOT NULL DEFAULT 25,
    daily_connect_limit INT NOT NULL DEFAULT 15,
    sent_today INT NOT NULL DEFAULT 0,
    last_reset_date DATE NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    INDEX idx_li_acc_tenant (tenant_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mkt_linkedin_campaigns (
    id BINARY(16) NOT NULL PRIMARY KEY,
    tenant_id BINARY(16) NOT NULL,
    name VARCHAR(200) NOT NULL,
    category_id BINARY(16) NULL,
    category_name VARCHAR(120) NULL,
    account_id BINARY(16) NULL,
    dispatch_mode VARCHAR(30) NOT NULL DEFAULT 'ASSISTED',
    value_proposition TEXT NULL,
    cta_text VARCHAR(255) NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
    total_items INT NOT NULL DEFAULT 0,
    sent_count INT NOT NULL DEFAULT 0,
    replied_count INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    INDEX idx_li_camp_tenant (tenant_id, updated_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mkt_linkedin_messages (
    id BINARY(16) NOT NULL PRIMARY KEY,
    tenant_id BINARY(16) NOT NULL,
    campaign_id BINARY(16) NOT NULL,
    lead_id BINARY(16) NULL,
    lead_name VARCHAR(160) NOT NULL,
    company VARCHAR(180) NULL,
    designation VARCHAR(140) NULL,
    interest VARCHAR(180) NULL,
    linkedin_url VARCHAR(500) NULL,
    connection_note TEXT NULL,
    dm_message TEXT NOT NULL,
    follow_up_message TEXT NULL,
    active_step VARCHAR(30) NOT NULL DEFAULT 'DM_1',
    status VARCHAR(30) NOT NULL DEFAULT 'QUEUED',
    external_chat_id VARCHAR(180) NULL,
    reply_text TEXT NULL,
    reply_sentiment VARCHAR(40) NULL,
    error_message VARCHAR(500) NULL,
    sent_at TIMESTAMP(6) NULL,
    replied_at TIMESTAMP(6) NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    INDEX idx_li_msg_camp (campaign_id, created_at),
    INDEX idx_li_msg_tenant_status (tenant_id, status),
    INDEX idx_li_msg_lead (lead_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
