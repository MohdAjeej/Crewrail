CREATE TABLE IF NOT EXISTS mkt_lead_categories (
    id BINARY(16) NOT NULL PRIMARY KEY,
    tenant_id BINARY(16) NOT NULL,
    name VARCHAR(120) NOT NULL,
    color VARCHAR(20) NOT NULL DEFAULT '#2563EB',
    description VARCHAR(255) NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    UNIQUE INDEX uq_lead_cat_tenant_name (tenant_id, name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mkt_lead_channels (
    id BINARY(16) NOT NULL PRIMARY KEY,
    tenant_id BINARY(16) NOT NULL,
    name VARCHAR(120) NOT NULL,
    color VARCHAR(20) NOT NULL DEFAULT '#7C3AED',
    description VARCHAR(255) NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    UNIQUE INDEX uq_lead_chan_tenant_name (tenant_id, name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mkt_leads (
    id BINARY(16) NOT NULL PRIMARY KEY,
    tenant_id BINARY(16) NOT NULL,
    name VARCHAR(160) NOT NULL,
    company VARCHAR(180) NULL,
    designation VARCHAR(140) NULL,
    email VARCHAR(255) NULL,
    phone VARCHAR(60) NULL,
    category_id BINARY(16) NULL,
    category_name VARCHAR(120) NULL,
    reference_channel_id BINARY(16) NULL,
    reference_channel_name VARCHAR(120) NULL,
    referrer_name VARCHAR(180) NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'WARM',
    pipeline VARCHAR(40) NOT NULL DEFAULT 'INITIAL_CONTACT',
    score INT NOT NULL DEFAULT 60,
    deal_value VARCHAR(60) NULL,
    next_follow_up DATE NULL,
    assigned_to VARCHAR(140) NULL,
    notes TEXT NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    INDEX idx_leads_tenant_updated (tenant_id, updated_at),
    INDEX idx_leads_tenant_cat (tenant_id, category_id),
    INDEX idx_leads_tenant_chan (tenant_id, reference_channel_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mkt_lead_interactions (
    id BINARY(16) NOT NULL PRIMARY KEY,
    tenant_id BINARY(16) NOT NULL,
    lead_id BINARY(16) NOT NULL,
    interaction_type VARCHAR(40) NOT NULL,
    note TEXT NOT NULL,
    logged_by VARCHAR(140) NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    INDEX idx_lead_int_lead (lead_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
