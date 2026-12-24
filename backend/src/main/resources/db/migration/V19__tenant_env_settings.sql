ALTER TABLE mkt_tenant_mail_settings
    ADD COLUMN groq_api_key VARCHAR(500) NULL AFTER chatbot_api_token,
    ADD COLUMN groq_model VARCHAR(120) NULL AFTER groq_api_key,
    ADD COLUMN gemini_api_key VARCHAR(500) NULL AFTER groq_model,
    ADD COLUMN serpapi_api_key VARCHAR(500) NULL AFTER gemini_api_key,
    ADD COLUMN serpapi_gl VARCHAR(16) NULL AFTER serpapi_api_key,
    ADD COLUMN serpapi_hl VARCHAR(16) NULL AFTER serpapi_gl,
    ADD COLUMN public_base_url VARCHAR(500) NULL AFTER serpapi_hl;
