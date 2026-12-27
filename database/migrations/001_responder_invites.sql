-- Run once against the existing emergency_response database.
ALTER TABLE responders ADD COLUMN IF NOT EXISTS phone VARCHAR(30);

CREATE TABLE IF NOT EXISTS responder_invites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_responder_invites_user ON responder_invites(user_id);
CREATE INDEX IF NOT EXISTS idx_dispatch_assignments_responder ON dispatch_assignments(responder_id, assigned_at DESC);
CREATE INDEX IF NOT EXISTS idx_emergency_updates_emergency ON emergency_updates(emergency_id, created_at DESC);
