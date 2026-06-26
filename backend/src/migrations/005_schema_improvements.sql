-- Migration 005: Schema improvements for accurate social posting records

-- 1. Track which FB page an update was posted to, and direct post URLs
ALTER TABLE updates
  ADD COLUMN IF NOT EXISTS fb_page_id  TEXT,   -- facebook_pages.page_id that was used
  ADD COLUMN IF NOT EXISTS fb_post_url TEXT,   -- https://facebook.com/{fb_post_id}
  ADD COLUMN IF NOT EXISTS x_post_url  TEXT;   -- https://twitter.com/i/web/status/{x_post_id}

-- 2. social_post_log — additional indexes for common query patterns
CREATE INDEX IF NOT EXISTS idx_social_log_platform
  ON social_post_log(platform);

CREATE INDEX IF NOT EXISTS idx_social_log_created
  ON social_post_log(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_social_log_external_id
  ON social_post_log(external_id) WHERE external_id IS NOT NULL;

-- 3. Faster FB-connection status lookup on users
CREATE INDEX IF NOT EXISTS idx_users_fb_user_id
  ON users(fb_user_id) WHERE fb_user_id IS NOT NULL;

-- 4. facebook_pages — faster lookup by page_id alone (cross-user admin queries)
CREATE INDEX IF NOT EXISTS idx_fb_pages_page_id
  ON facebook_pages(page_id);
