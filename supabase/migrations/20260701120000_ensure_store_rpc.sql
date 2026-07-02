-- Collapses the OAuth-callback store-lookup+create+onboarding-check into a single
-- round-trip. Called from app/auth/callback/route.ts. SECURITY DEFINER so it can
-- INSERT into stores regardless of the invoking user's grants; owner_id is bound
-- to the authenticated user id passed by the callback (never trusted from client).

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
  v_source text := coalesce(nullif(p_signup_source, ''), 'direct');
  v_account_status text := case when v_source = 'onsite' then 'pending_approval' else 'approved' end;
  v_now timestamptz := now();
begin
  select * into v_store from stores where owner_id = p_user;

  if not found then
    insert into stores(
      owner_id, name, currency, price_code, default_paper_size, default_language,
      brand_primary_color, brand_accent_color, signup_source, account_status,
      trial_credits_total, trial_credits_used, trial_started_at, trial_expires_at,
      approved_at, country_code
    ) values (
      p_user,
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
