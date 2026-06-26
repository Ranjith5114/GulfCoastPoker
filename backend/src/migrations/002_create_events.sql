-- Migration 002: Events table
CREATE TYPE event_status AS ENUM ('upcoming', 'live', 'past');

CREATE TABLE IF NOT EXISTS events (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title             VARCHAR(255) NOT NULL,
  short_title       VARCHAR(100),
  status            event_status NOT NULL DEFAULT 'upcoming',
  featured          BOOLEAN NOT NULL DEFAULT FALSE,
  start_date        TIMESTAMPTZ NOT NULL,
  end_date          TIMESTAMPTZ NOT NULL,
  -- Venue
  venue_name        VARCHAR(255) NOT NULL,
  venue_address     TEXT,
  venue_room        VARCHAR(100),
  -- Buy-in & prizes
  buy_in            INTEGER NOT NULL,          -- cents
  guarantee         BIGINT NOT NULL DEFAULT 0, -- cents
  total_entries     INTEGER,
  prize_pool        BIGINT,                    -- cents
  players_remaining INTEGER,
  winner_name       VARCHAR(255),
  winner_prize      BIGINT,                    -- cents
  -- Structure (stored as JSONB for flexibility)
  structure         JSONB NOT NULL DEFAULT '{}',
  schedule          JSONB NOT NULL DEFAULT '[]',
  -- Metadata
  thumbnail_url     TEXT,
  created_by        UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_events_status     ON events(status);
CREATE INDEX idx_events_start_date ON events(start_date DESC);
CREATE INDEX idx_events_featured   ON events(featured) WHERE featured = TRUE;

CREATE TRIGGER events_updated_at BEFORE UPDATE ON events
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
