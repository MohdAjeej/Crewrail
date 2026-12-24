-- Remove any previously scraped or synced Toronto real-estate/home rows from O2i - K12 AR VR workspace
-- so ONLY K-12 AR/VR, STEM Robotics & School leads appear here.

DELETE FROM mkt_scraped_leads
 WHERE tenant_id = UUID_TO_BIN('22222222-2222-2222-2222-222222222203')
   AND (
       bhk_type IN ('1BHK', '2BHK', '3BHK', 'STUDIO', 'OTHER')
       OR intent_type IN ('BUY', 'RENT', 'INVEST')
       OR city LIKE '%Toronto%'
   );

DELETE FROM mkt_leads
 WHERE tenant_id = UUID_TO_BIN('22222222-2222-2222-2222-222222222203')
   AND (
       category_name LIKE 'Toronto%'
       OR interest LIKE '%BHK%'
       OR interest LIKE '%STUDIO%'
       OR company LIKE '%Toronto%'
       OR notes LIKE '%Toronto%'
   );

DELETE FROM mkt_lead_categories
 WHERE tenant_id = UUID_TO_BIN('22222222-2222-2222-2222-222222222203')
   AND name LIKE 'Toronto%';

DELETE FROM mkt_lead_channels
 WHERE tenant_id = UUID_TO_BIN('22222222-2222-2222-2222-222222222203')
   AND name = 'Toronto Lead Scraper';

UPDATE mkt_scraper_configs
   SET last_run_at = NULL,
       last_run_summary = NULL
 WHERE tenant_id = UUID_TO_BIN('22222222-2222-2222-2222-222222222203');
