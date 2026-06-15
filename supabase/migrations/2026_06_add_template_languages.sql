-- Template language browse-mode + separate Marathi hero storage.
--
-- The app currently browses templates from the local catalog (lib/sample-templates.ts);
-- this migration future-proofs the Supabase `templates` table so a DB-backed source can
-- drop in later (see getTemplates / getTemplateBySlug in lib/sample-templates.ts and
-- HERO_BUCKET_BY_LANGUAGE in lib/template-assets.ts).
--
-- Storage buckets to create in the Supabase dashboard (Storage -> New bucket, public):
--   header-images-en   -> English flyer hero images
--   header-images-mr   -> Marathi flyer hero images
-- Each template row stores the final public URL in hero_image_url / preview_image_url.
-- Bucket is chosen by template.language:
--   en -> header-images-en, mr -> header-images-mr  (HERO_BUCKET_BY_LANGUAGE)

alter table templates
  add column if not exists template_group_key text,
  add column if not exists language text default 'en',
  add column if not exists language_label text,
  add column if not exists hero_image_url text,
  add column if not exists hero_mode text default 'designed_image',
  add column if not exists style_json jsonb default '{}'::jsonb,
  add column if not exists layout_json jsonb default '{}'::jsonb,
  add column if not exists default_copy jsonb default '{}'::jsonb,
  add column if not exists grid_layout_type text default 'uniform_5x3';

-- Backfill existing rows as English variants.
update templates
set
  language = coalesce(language, 'en'),
  language_label = coalesce(language_label, 'English'),
  template_group_key = coalesce(template_group_key, regexp_replace(slug, '-en$|-mr$', ''))
where language is null
   or language_label is null
   or template_group_key is null;

-- Optional integrity guard: language is restricted to supported values.
do $$
begin
  if not exists (
    select 1 from information_schema.constraint_column_usage
    where table_name = 'templates' and constraint_name = 'templates_language_check'
  ) then
    alter table templates
      add constraint templates_language_check check (language in ('en', 'mr'));
  end if;
end $$;
