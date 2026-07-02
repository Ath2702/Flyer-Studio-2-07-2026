-- Security hardening (launch): two fixes.
--
-- FIX #2 — usage_log is user-writable via the "owners write usage" policy, so a
-- user could DELETE/UPDATE their own usage rows and reset any server-side counter
-- derived from usage_log. Nothing in the live product writes usage_log via the
-- user client (only the disabled AI Lab did), so making it read-only for regular
-- users is safe. Writes now require the service-role (which bypasses RLS). If AI
-- Lab is re-enabled, its usage writes must use the admin/service-role client.
drop policy if exists "owners write usage" on public.usage_log;
-- "owners read usage" (SELECT) stays in place so owners can still see their usage.

-- FIX #3 — ensure_store_and_onboarding_state was SECURITY DEFINER and trusted the
-- caller-supplied p_user, so an authenticated user could pass someone else's id to
-- read that user's store_id + onboarding state, or create a store owned by another
-- user (squatting). Bind identity to auth.uid() when a JWT is present; only a
-- session-less service-role caller (auth.uid() IS NULL) may act on behalf of p_user.
create or replace function public.ensure_store_and_onboarding_state(
  p_user uuid,
  p_display_name text,
  p_signup_source text
)
returns table(store_id uuid, onboarding_complete boolean)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_store stores%rowtype;
  v_uid uuid := coalesce(auth.uid(), p_user);
  v_source text := coalesce(nullif(p_signup_source, ''), 'direct');
  v_account_status text := case when v_source = 'onsite' then 'pending_approval' else 'approved' end;
  v_now timestamptz := now();
begin
  -- An authenticated caller may only ensure THEIR OWN store.
  if auth.uid() is not null and auth.uid() <> p_user then
    raise exception 'forbidden: cannot ensure a store for another user';
  end if;

  select * into v_store from stores where owner_id = v_uid;

  if not found then
    insert into stores(
      owner_id, name, currency, price_code, default_paper_size, default_language,
      brand_primary_color, brand_accent_color, signup_source, account_status,
      trial_credits_total, trial_credits_used, trial_started_at, trial_expires_at,
      approved_at, country_code
    ) values (
      v_uid,
      coalesce(nullif(trim(p_display_name), ''), 'My') || '''s Store',
      'INR', 'MRP', 'A4', 'en',
      '#ED1648', '#FFD700', v_source, v_account_status,
      3, 0, v_now, v_now + interval '3 days',
      case when v_account_status = 'approved' then v_now else null end,
      'IN'
    )
    returning * into v_store;
  end if;

  return query select
    v_store.id,
    (
      v_store.onboarding_completed_at is not null
      and v_store.terms_accepted_at is not null
      and v_store.privacy_accepted_at is not null
      and coalesce(v_store.state, '') <> ''
      and coalesce(v_store.country_code, '') = 'IN'
      and coalesce(v_store.name, '') <> ''
      and lower(coalesce(v_store.name, '')) not like '%''s store'
    );
end
$$;

revoke all on function public.ensure_store_and_onboarding_state(uuid, text, text) from public;
grant execute on function public.ensure_store_and_onboarding_state(uuid, text, text) to authenticated, service_role;
