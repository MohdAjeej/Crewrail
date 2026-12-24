-- Pre-configure the automated K12 AR/VR & STEM Client Scraper for O2i - K12 AR VR workspace
-- Based on https://o2i.tech/ offerings (AR/VR Labs, AI & Robotics, DIY IoT/3D Printing, NEP 2020 & ATL Labs)

INSERT INTO mkt_scraper_configs (
    tenant_id,
    enabled,
    city,
    bhk_types,
    intent_type,
    subreddits,
    custom_keywords,
    auto_save_to_crm,
    updated_at
) VALUES (
    UUID_TO_BIN('22222222-2222-2222-2222-222222222203'),
    TRUE,
    'India (Delhi NCR, Bengaluru, Mumbai, Pune)',
    'AR_VR_LAB,STEM_ROBOTICS,VR_CURRICULUM,ATL_NEP_LAB',
    'ALL',
    'edtech,k12sysadmin,Teachers,CBSE,IndianAcademia',
    'K12 AR VR lab, Atal Tinkering Lab, STEM robotics lab, CBSE smart classroom, school principal, NEP 2020',
    TRUE,
    CURRENT_TIMESTAMP(6)
)
ON DUPLICATE KEY UPDATE
    enabled = VALUES(enabled),
    city = VALUES(city),
    bhk_types = VALUES(bhk_types),
    intent_type = VALUES(intent_type),
    subreddits = VALUES(subreddits),
    custom_keywords = VALUES(custom_keywords),
    auto_save_to_crm = VALUES(auto_save_to_crm),
    updated_at = CURRENT_TIMESTAMP(6);
