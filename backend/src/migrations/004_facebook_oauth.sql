-- Migration 004: Facebook OAuth integration
-- Adds per-user FB token storage and a facebook_pages table

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS fb_user_id       TEXT,
  ADD COLUMN IF NOT EXISTS fb_access_token  TEXT,
  ADD COLUMN IF NOT EXISTS fb_token_expires TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS facebook_pages (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  page_id       TEXT NOT NULL,
  page_name     TEXT NOT NULL,
  page_category TEXT,
  page_token    TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, page_id)
);

CREATE INDEX IF NOT EXISTS idx_fb_pages_user ON facebook_pages(user_id);

CREATE TRIGGER facebook_pages_updated_at BEFORE UPDATE ON facebook_pages
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
