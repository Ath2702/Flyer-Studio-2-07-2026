-- Make the `templates` table readable by the app.
--
-- Root cause of "Templates page still shows the local image": the table has RLS
-- enabled with NO select policy, so anon/authenticated reads return 0 rows
-- (PostgREST replies HTTP 200 with []). The frontend therefore falls back to the
-- local sample templates. This policy grants public read of active/published rows.
--
-- Run this in the Supabase SQL editor (or `supabase db push`). It is idempotent.

-- Optional publishing flags (no-ops if they already exist).
alter table templates
  add column if not exists is_active boolean default true,
  add column if not exists is_published boolean default true;

alter table templates enable row level security;

drop policy if exists "public read templates" on templates;
create policy "public read templates" on templates
  for select
  using (coalesce(is_active, true) and coalesce(is_published, true));

grant select on templates to anon, authenticated;
