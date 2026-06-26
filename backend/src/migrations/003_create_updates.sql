-- Migration 003: Updates & media tables
CREATE TYPE update_type AS ENUM ('chip_count', 'live_note', 'bustout', 'result', 'schedule');

CREATE TABLE IF NOT EXISTS updates (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  event_id     UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  author_id    UUID REFERENCES users(id) ON DELETE SET NULL,
  type         update_type NOT NULL DEFAULT 'live_note',
  title        VARCHAR(255) NOT NULL,
  content      TEXT NOT NULL,
  chip_counts  JSONB NOT NULL DEFAULT '[]',   -- [{player, chips, seat}]
  channels     TEXT[] NOT NULL DEFAULT '{}',  -- ['website','facebook','twitter']
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  -- Social cross-post tracking
  fb_post_id   VARCHAR(100),
  x_post_id    VARCHAR(100),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_updates_event_id  ON updates(event_id, created_at DESC);
CREATE INDEX idx_updates_type      ON updates(type);
CREATE INDEX idx_updates_published ON updates(is_published) WHERE is_published = TRUE;

CREATE TRIGGER updates_updated_at BEFORE UPDATE ON updates
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Media attachments (linked to updates)
CREATE TYPE media_type AS ENUM ('image', 'audio', 'video');

CREATE TABLE IF NOT EXISTS media (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  update_id   UUID NOT NULL REFERENCES updates(id) ON DELETE CASCADE,
  event_id    UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  media_type  media_type NOT NULL,
  s3_key      TEXT NOT NULL,
  cdn_url     TEXT NOT NULL,
  file_name   VARCHAR(255),
  file_size   BIGINT,
  mime_type   VARCHAR(100),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_media_update_id ON media(update_id);
CREATE INDEX idx_media_event_id  ON media(event_id);

-- Social post log (audit trail for all cross-posts)
CREATE TABLE IF NOT EXISTS social_post_log (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  update_id    UUID REFERENCES updates(id) ON DELETE SET NULL,
  platform     VARCHAR(20) NOT NULL,    -- 'facebook' | 'twitter'
  status       VARCHAR(20) NOT NULL,    -- 'success' | 'failed' | 'pending'
  external_id  VARCHAR(100),            -- FB post ID or X tweet ID
  payload      JSONB,
  response     JSONB,
  error_msg    TEXT,
  attempts     INTEGER NOT NULL DEFAULT 1,
  posted_at    TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_social_post_log_update ON social_post_log(update_id);
CREATE INDEX idx_social_post_log_status ON social_post_log(status);
