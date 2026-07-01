-- Migration 006: Add description field to events
ALTER TABLE events
  ADD COLUMN IF NOT EXISTS description TEXT;
