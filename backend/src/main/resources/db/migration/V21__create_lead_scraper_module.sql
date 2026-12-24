CREATE TABLE mkt_scraped_leads (
    id BINARY(16) NOT NULL PRIMARY KEY,
    tenant_id BINARY(16) NOT NULL,
    external_key VARCHAR(255) NOT NULL,
    source VARCHAR(80) NOT NULL,
    source_url VARCHAR(700) NULL,
    author_name VARCHAR(180) NULL,
    author_profile_url VARCHAR(500) NULL,
    contact_email VARCHAR(255) NULL,
    contact_phone VARCHAR(60) NULL,
    title VARCHAR(320) NOT NULL,
    snippet TEXT NULL,
    city VARCHAR(120) NULL,
    bhk_type VARCHAR(40) NOT NULL DEFAULT 'OTHER',
    intent_type VARCHAR(40) NOT NULL DEFAULT 'RENT',
    budget VARCHAR(80) NULL,
    urgency_score INT NOT NULL DEFAULT 60,
    status VARCHAR(20) NOT NULL DEFAULT 'WARM',
    saved_to_crm BOOLEAN NOT NULL DEFAULT FALSE,
    crm_lead_id BINARY(16) NULL,
    posted_at TIMESTAMP(6) NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    UNIQUE INDEX uq_scraped_tenant_key (tenant_id, external_key),
    INDEX idx_scraped_tenant_bhk (tenant_id, bhk_type, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE mkt_scraper_configs (
    tenant_id BINARY(16) NOT NULL PRIMARY KEY,
    enabled BOOLEAN NOT NULL DEFAULT FALSE,
    city VARCHAR(120) NOT NULL DEFAULT 'Toronto, Canada',
    bhk_types VARCHAR(180) NOT NULL DEFAULT '1BHK,2BHK,3BHK',
    intent_type VARCHAR(40) NOT NULL DEFAULT 'ALL',
    subreddits VARCHAR(500) NOT NULL DEFAULT 'TorontoRenting,torontorealestate,TorontoHousing,askTO',
    custom_keywords VARCHAR(500) NULL,
    auto_save_to_crm BOOLEAN NOT NULL DEFAULT TRUE,
    last_run_at TIMESTAMP(6) NULL,
    last_run_summary VARCHAR(500) NULL,
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Default Toronto GTA configuration for Remax (Real Estate) workspace
INSERT IGNORE INTO mkt_scraper_configs (tenant_id, enabled, city, bhk_types, intent_type, subreddits, custom_keywords, auto_save_to_crm)
VALUES (
    UUID_TO_BIN('22222222-2222-2222-2222-222222222201'),
    TRUE,
    'Toronto, Canada',
    '1BHK,2BHK,3BHK',
    'ALL',
    'TorontoRenting,torontorealestate,TorontoHousing,askTO',
    'condo,apartment,townhouse,Downtown Toronto,North York,Scarborough,Mississauga,Etobicoke',
    TRUE
);
