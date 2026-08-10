-- Migration 013: Add PostGIS coordinates to events table
-- PostGIS extension is already enabled on the public schema

-- 1. Add geometry column for single-location events
ALTER TABLE events
  ADD COLUMN IF NOT EXISTS coordinates geometry(Point, 4326);

-- 2. Add place_id for Google Places reference
ALTER TABLE events
  ADD COLUMN IF NOT EXISTS place_id TEXT;

-- 3. Create a spatial index for efficient geo-queries
CREATE INDEX IF NOT EXISTS idx_events_coordinates ON events USING GIST (coordinates);
