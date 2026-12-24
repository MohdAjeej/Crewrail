-- Set O2i - K12 AR VR scraper location to Toronto, Canada (Ontario / GTA schools, school boards, STEM & AR/VR labs)

UPDATE mkt_scraper_configs
   SET enabled = TRUE,
       city = 'Toronto, Canada',
       bhk_types = 'AR_VR_LAB,STEM_ROBOTICS,VR_CURRICULUM,ATL_NEP_LAB',
       intent_type = 'ALL',
       subreddits = 'OntarioTeachers,edtech,k12sysadmin,Teachers,CanadianTeachers',
       custom_keywords = 'K12 AR VR lab, STEM robotics lab, school principal Toronto, Ontario school board EdTech, VR classroom GTA',
       auto_save_to_crm = TRUE,
       last_run_at = NULL,
       last_run_summary = NULL,
       updated_at = CURRENT_TIMESTAMP(6)
 WHERE tenant_id = UUID_TO_BIN('22222222-2222-2222-2222-222222222203');
