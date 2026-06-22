-- Close the image_bank write hole (Supabase advisor ERROR: rls_disabled_in_public).
--
-- FINDING (verified on alphenta-flyer-studio-test, same schema as live): the
-- image_bank table has RLS DISABLED and anon + authenticated hold full
-- INSERT/UPDATE/DELETE/TRUNCATE grants. That means anyone holding the public anon
-- key can rewrite or wipe the entire shared product catalog. Public READ of the
-- catalog is intended; public WRITE is not.
--
-- FIX (strengthens, never weakens): enable RLS, add a public SELECT policy so the
-- catalog stays readable (the search/facets RPCs are SECURITY INVOKER and read as
-- the caller's role), and add NO write policy so anon/authenticated writes are
-- denied. The image-bank ingest scripts use the service-role key, which bypasses
-- RLS, so admin uploads keep working. As defense-in-depth we also revoke the
-- direct write grants from anon/authenticated.
--
-- Additive + reversible: `alter table public.image_bank disable row level security;`
-- plus `drop policy` and re-granting restores the prior state.

alter table public.image_bank enable row level security;

drop policy if exists "public read image_bank" on public.image_bank;
create policy "public read image_bank"
  on public.image_bank
  for select
  using (true);

revoke insert, update, delete, truncate on public.image_bank from anon, authenticated;
