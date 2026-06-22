-- Revoke public write access to the global image_bank catalog (LIVE-targeted).
--
-- CONTEXT: live verification of ktlosjkidtwypppohiuf (2026-06-22) showed image_bank
-- ALREADY has RLS enabled + a public SELECT policy + a working search RPC, but
-- anon AND authenticated still hold INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES,
-- TRIGGER. That means the public anon key can still rewrite/wipe the shared
-- catalog. Because RLS + the read policy already exist on live, the full
-- 20260622132000 migration is NOT appropriate for live (it would duplicate the
-- policy and under-revoke). This migration is the minimal, surgical fix:
-- revoke every write privilege from anon/authenticated and (idempotently) ensure
-- SELECT remains. service_role keeps full privileges and bypasses RLS, so the
-- image-bank ingest scripts are unaffected.
--
-- Additive to security posture, reversible (re-grant to undo), changes no row data.

begin;

revoke insert, update, delete, truncate, references, trigger
  on table public.image_bank
  from anon, authenticated;

grant select
  on table public.image_bank
  to anon, authenticated;

commit;
