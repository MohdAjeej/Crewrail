-- Clean ALL home/real-estate leads and non-K12 categories/channels from O2i - K12 AR VR (22222222-2222-2222-2222-222222222203)
-- and seed clean K-12 AR/VR & STEM taxonomy + reset last_run_at so fresh Toronto K-12 client scan triggers automatically.

DELETE FROM mkt_lead_interactions
 WHERE tenant_id = UUID_TO_BIN('22222222-2222-2222-2222-222222222203')
   AND lead_id IN (
       SELECT id FROM (
           SELECT id FROM mkt_leads
            WHERE tenant_id = UUID_TO_BIN('22222222-2222-2222-2222-222222222203')
              AND (
                  UPPER(COALESCE(designation, '')) LIKE '%BUY%'
                  OR UPPER(COALESCE(designation, '')) LIKE '%RENT%'
                  OR UPPER(COALESCE(designation, '')) LIKE '%SEEKER%'
                  OR UPPER(COALESCE(interest, '')) LIKE '%BHK%'
                  OR UPPER(COALESCE(interest, '')) LIKE '%STUDIO%'
                  OR UPPER(COALESCE(interest, '')) LIKE '%BUY%'
                  OR UPPER(COALESCE(interest, '')) LIKE '%RENT%'
                  OR UPPER(COALESCE(category_name, '')) LIKE 'TORONTO%'
                  OR UPPER(COALESCE(reference_channel_name, '')) LIKE '%TORONTO%'
                  OR LOWER(COALESCE(name, '')) LIKE '%home seeker%'
                  OR LOWER(COALESCE(notes, '')) LIKE '%condo%'
                  OR LOWER(COALESCE(notes, '')) LIKE '%bedroom%'
                  OR LOWER(COALESCE(notes, '')) LIKE '%for rent%'
                  OR LOWER(COALESCE(notes, '')) LIKE '%re/max%'
                  OR LOWER(COALESCE(notes, '')) LIKE '%apartment%'
              )
       ) tmp
   );

DELETE FROM mkt_leads
 WHERE tenant_id = UUID_TO_BIN('22222222-2222-2222-2222-222222222203')
   AND (
       UPPER(COALESCE(designation, '')) LIKE '%BUY%'
       OR UPPER(COALESCE(designation, '')) LIKE '%RENT%'
       OR UPPER(COALESCE(designation, '')) LIKE '%SEEKER%'
       OR UPPER(COALESCE(interest, '')) LIKE '%BHK%'
       OR UPPER(COALESCE(interest, '')) LIKE '%STUDIO%'
       OR UPPER(COALESCE(interest, '')) LIKE '%BUY%'
       OR UPPER(COALESCE(interest, '')) LIKE '%RENT%'
       OR UPPER(COALESCE(category_name, '')) LIKE 'TORONTO%'
       OR UPPER(COALESCE(reference_channel_name, '')) LIKE '%TORONTO%'
       OR LOWER(COALESCE(name, '')) LIKE '%home seeker%'
       OR LOWER(COALESCE(notes, '')) LIKE '%condo%'
       OR LOWER(COALESCE(notes, '')) LIKE '%bedroom%'
       OR LOWER(COALESCE(notes, '')) LIKE '%for rent%'
       OR LOWER(COALESCE(notes, '')) LIKE '%re/max%'
       OR LOWER(COALESCE(notes, '')) LIKE '%apartment%'
   );

DELETE FROM mkt_scraped_leads
 WHERE tenant_id = UUID_TO_BIN('22222222-2222-2222-2222-222222222203')
   AND (
       bhk_type IN ('1BHK', '2BHK', '3BHK', 'STUDIO', 'OTHER')
       OR intent_type IN ('BUY', 'RENT', 'INVEST')
       OR LOWER(CONCAT(title, ' ', COALESCE(snippet, ''))) REGEXP '1bhk|2bhk|3bhk|condo|bedroom|for rent|re/max|remax|torontorenting'
   );

DELETE FROM mkt_lead_categories
 WHERE tenant_id = UUID_TO_BIN('22222222-2222-2222-2222-222222222203')
   AND name IN ('Command Center Vehicles', 'Simulators', 'Drones', 'Toronto - 1BHK / 1BR', 'Toronto - 2BHK / 2BR', 'Toronto - 3BHK / 3BR', 'Toronto - Studio', 'Toronto Real Estate Seekers');

DELETE FROM mkt_lead_channels
 WHERE tenant_id = UUID_TO_BIN('22222222-2222-2222-2222-222222222203')
   AND (name LIKE '%Toronto%' OR name LIKE 'Reddit r/Toronto%');

INSERT IGNORE INTO mkt_lead_categories (id, tenant_id, name, color, description) VALUES
    (UUID_TO_BIN('33330000-0000-0000-0000-000000000101'), UUID_TO_BIN('22222222-2222-2222-2222-222222222203'), 'K12 - AR/VR Classroom Lab', '#2563EB', 'Turnkey K-12 AR/VR classroom setups & immersive labs'),
    (UUID_TO_BIN('33330000-0000-0000-0000-000000000102'), UUID_TO_BIN('22222222-2222-2222-2222-222222222203'), 'K12 - STEM & Robotics Lab', '#7C3AED', 'AI, IoT & app-based STEM robotics labs for schools'),
    (UUID_TO_BIN('33330000-0000-0000-0000-000000000103'), UUID_TO_BIN('22222222-2222-2222-2222-222222222203'), 'K12 - VR Curriculum & DIY Kits', '#0D9488', 'Hands-on VR Junior & DIY STEM learning kits'),
    (UUID_TO_BIN('33330000-0000-0000-0000-000000000104'), UUID_TO_BIN('22222222-2222-2222-2222-222222222203'), 'K12 - Atal Tinkering & NEP Lab', '#D97706', 'Innovation makerspaces, NEP & district school labs');

INSERT IGNORE INTO mkt_lead_channels (id, tenant_id, name, color, description) VALUES
    (UUID_TO_BIN('44440000-0000-0000-0000-000000000101'), UUID_TO_BIN('22222222-2222-2222-2222-222222222203'), 'O2i K12 AR/VR Client Scraper', '#2563EB', 'Automated school, principal & EdTech lead finder'),
    (UUID_TO_BIN('44440000-0000-0000-0000-000000000102'), UUID_TO_BIN('22222222-2222-2222-2222-222222222203'), 'LinkedIn School Outreach', '#0A66C2', 'School principals, STEM heads & directors on LinkedIn'),
    (UUID_TO_BIN('44440000-0000-0000-0000-000000000103'), UUID_TO_BIN('22222222-2222-2222-2222-222222222203'), 'EdTech Tenders & RFPs', '#059669', 'School board RFPs, grants & innovation lab tenders');

UPDATE mkt_scraper_configs
   SET last_run_at = NULL,
       last_run_summary = NULL
 WHERE tenant_id = UUID_TO_BIN('22222222-2222-2222-2222-222222222203');
