-- Security FIX #1 — paywall / privilege-escalation bypass.
--
-- The "owners write stores" RLS policy is row-level only, so an authenticated user
-- could update ANY column of their own store row via the client SDK — including
-- plan, plan_expires_at, credits_used, account_status and the trial_* columns —
-- granting themselves free Pro + unlimited credits + a self-approved account.
--
-- Fix: a BEFORE UPDATE trigger that freezes billing/account columns to their prior
-- values for any non-privileged caller. Legitimate server writes (credit
-- consumption, trial usage, account lock) go through the service-role client, which
-- runs as `service_role` and is allowed through. Profile columns (name, address,
-- brand colours, onboarding/legal fields, …) are untouched, so normal store edits
-- keep working.
--
-- DEPLOY ORDER: ship the app code that routes billing writes through the
-- service-role admin client (lib/credits.ts, lib/server/account-gate.ts) BEFORE
-- applying this migration, otherwise the server's own credit writes would be
-- reverted. The code change is harmless before the trigger exists.

create or replace function public.stores_protect_billing_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Privileged roles (service-role from the server, plus DB admins running SQL)
  -- may change anything.
  if current_user in ('service_role', 'postgres', 'supabase_admin') then
    return new;
  end if;

  -- Everyone else (the `authenticated` user role) cannot move billing/account
  -- state: silently pin these columns to their existing values.
  new.plan                := old.plan;
  new.plan_expires_at     := old.plan_expires_at;
  new.credits_used        := old.credits_used;
  new.credits_reset_at    := old.credits_reset_at;
  new.account_status      := old.account_status;
  new.access_locked_at    := old.access_locked_at;
  new.approved_at         := old.approved_at;
  new.trial_credits_total := old.trial_credits_total;
  new.trial_credits_used  := old.trial_credits_used;
  new.trial_started_at    := old.trial_started_at;
  new.trial_expires_at    := old.trial_expires_at;
  new.trial_templates_used:= old.trial_templates_used;
  new.signup_source       := old.signup_source;
  return new;
end
$$;

drop trigger if exists stores_protect_billing on public.stores;
create trigger stores_protect_billing
  before update on public.stores
  for each row
  execute function public.stores_protect_billing_columns();
