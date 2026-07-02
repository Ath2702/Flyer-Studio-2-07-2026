ALTER TABLE stores
  ADD COLUMN IF NOT EXISTS owner_name text,
  ADD COLUMN IF NOT EXISTS store_category text,
  ADD COLUMN IF NOT EXISTS country_code text NOT NULL DEFAULT 'IN',
  ADD COLUMN IF NOT EXISTS state text,
  ADD COLUMN IF NOT EXISTS terms_accepted_at timestamptz,
  ADD COLUMN IF NOT EXISTS terms_version text,
  ADD COLUMN IF NOT EXISTS privacy_accepted_at timestamptz,
  ADD COLUMN IF NOT EXISTS privacy_version text,
  ADD COLUMN IF NOT EXISTS onboarding_completed_at timestamptz;

CREATE INDEX IF NOT EXISTS stores_owner_onboarding_idx
  ON stores (owner_id, onboarding_completed_at);
