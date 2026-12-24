ALTER TABLE dms_tenants
    ADD COLUMN slug VARCHAR(80) NULL AFTER name,
    ADD COLUMN brand_subtitle VARCHAR(160) NULL AFTER slug;

UPDATE dms_tenants
   SET name = 'O2i Master',
       slug = 'o2i-master',
       brand_subtitle = 'Enterprise AI & Sovereign Operations'
 WHERE id = UUID_TO_BIN('11111111-1111-1111-1111-111111111111');

-- Promote existing non-client accounts on Master tenant to SUPER_ADMIN so current admin access stays full
UPDATE iam_users
   SET role = 'SUPER_ADMIN'
 WHERE tenant_id = UUID_TO_BIN('11111111-1111-1111-1111-111111111111')
   AND role IN ('USER', 'ADMIN');

-- Seed the 5 isolated Marketing Client Workspaces
INSERT IGNORE INTO dms_tenants (id, name, slug, brand_subtitle) VALUES
    (UUID_TO_BIN('22222222-2222-2222-2222-222222222201'), 'Remax (Real Estate)', 'remax', 'Real Estate Marketing'),
    (UUID_TO_BIN('22222222-2222-2222-2222-222222222202'), 'Gold Jewellery', 'gold-jewellery', 'Luxury Jewellery Marketing'),
    (UUID_TO_BIN('22222222-2222-2222-2222-222222222203'), 'O2i - K12 AR VR', 'k12-ar-vr', 'K12 AR/VR Education'),
    (UUID_TO_BIN('22222222-2222-2222-2222-222222222204'), 'Spreading Smiles', 'spreading-smiles', 'Dental & Healthcare Care'),
    (UUID_TO_BIN('22222222-2222-2222-2222-222222222205'), 'O2i - Defense - Health Care', 'defense-healthcare', 'Defense & Healthcare AI');

-- Per-tenant SMTP, IMAP, and Chatbot monitoring integration table
CREATE TABLE mkt_tenant_mail_settings (
    tenant_id BINARY(16) PRIMARY KEY,
    smtp_host VARCHAR(255) NULL,
    smtp_port INT NULL,
    smtp_username VARCHAR(320) NULL,
    smtp_password VARCHAR(500) NULL,
    smtp_ssl BOOLEAN NOT NULL DEFAULT TRUE,
    smtp_starttls BOOLEAN NOT NULL DEFAULT FALSE,
    smtp_auth BOOLEAN NOT NULL DEFAULT TRUE,
    from_email VARCHAR(320) NULL,
    from_name VARCHAR(160) NULL,
    reply_to_email VARCHAR(320) NULL,
    imap_host VARCHAR(255) NULL,
    imap_port INT NULL,
    imap_username VARCHAR(320) NULL,
    imap_password VARCHAR(500) NULL,
    imap_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    chatbot_api_url VARCHAR(500) NULL,
    chatbot_api_token VARCHAR(500) NULL,
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_tenant_mail_settings_tenant FOREIGN KEY (tenant_id) REFERENCES dms_tenants(id) ON DELETE CASCADE
);
