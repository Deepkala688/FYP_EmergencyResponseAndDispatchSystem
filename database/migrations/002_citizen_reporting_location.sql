-- Adds citizen incident category and optional one-time location sharing.
ALTER TABLE emergencies
  ADD COLUMN IF NOT EXISTS reported_category VARCHAR(60);

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS location_latitude NUMERIC(9,6),
  ADD COLUMN IF NOT EXISTS location_longitude NUMERIC(9,6),
  ADD COLUMN IF NOT EXISTS location_shared BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS location_updated_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_emergencies_reporter_created
  ON emergencies(reporter_id, created_at DESC);
