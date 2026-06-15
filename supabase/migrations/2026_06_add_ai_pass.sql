-- AI Pass: a paid add-on (on top of the Pro plan) that unlocks the premium AI Lab
-- tier (gpt-4o copy + AI-generated hero images). Granted manually via SQL for now,
-- like the rest of the billing flow. ai_pass_expires_at NULL = no expiry.

alter table stores
  add column if not exists ai_pass boolean not null default false,
  add column if not exists ai_pass_expires_at timestamptz;
