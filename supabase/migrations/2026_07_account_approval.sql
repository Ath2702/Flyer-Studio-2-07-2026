ALTER TABLE stores
  ADD COLUMN IF NOT EXISTS account_status text NOT NULL DEFAULT 'pending_approval'
    CHECK (account_status IN ('pending_approval', 'approved', 'suspended', 'locked')),
  ADD COLUMN IF NOT EXISTS signup_source text NOT NULL DEFAULT 'direct'
    CHECK (signup_source IN ('direct', 'social', 'onsite')),
  ADD COLUMN IF NOT EXISTS trial_credits_total integer NOT NULL DEFAULT 3,
  ADD COLUMN IF NOT EXISTS trial_credits_used integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS trial_started_at timestamptz,
  ADD COLUMN IF NOT EXISTS trial_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS trial_templates_used uuid[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS access_locked_at timestamptz,
  ADD COLUMN IF NOT EXISTS approved_at timestamptz,
  ADD COLUMN IF NOT EXISTS approved_by text;

CREATE TABLE IF NOT EXISTS admin_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz DEFAULT now(),
  type text NOT NULL,
  store_id uuid REFERENCES stores ON DELETE CASCADE,
  user_email text,
  user_name text,
  read boolean DEFAULT false,
  metadata jsonb
);

ALTER TABLE admin_notifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON admin_notifications FROM anon, authenticated;
GRANT ALL ON admin_notifications TO service_role;
