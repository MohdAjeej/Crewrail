ALTER TABLE mkt_blog_posts
    ADD COLUMN cover_image_url VARCHAR(500) NULL,
    ADD COLUMN cover_image_prompt TEXT NULL,
    ADD COLUMN cover_image_mime VARCHAR(80) NULL,
    ADD COLUMN cover_image_data LONGBLOB NULL;
