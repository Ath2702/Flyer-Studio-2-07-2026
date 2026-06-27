-- Cache hierarchy + search indexing support.
--
-- Safe to run repeatedly. This migration adds indexes for the public template
-- directory API and image-bank search, plus Postgres notifications that an
-- external Redis invalidation worker can subscribe to.

create extension if not exists pg_trgm;

create index if not exists templates_public_directory_idx
  on public.templates (is_active, is_published, sort_order, created_at desc)
  where coalesce(is_active, true) = true
    and coalesce(is_published, true) = true;

create index if not exists image_bank_active_filter_covering_idx
  on public.image_bank (is_active, source, category, brand, popularity_score desc, created_at desc);

create index if not exists image_bank_search_fts_covering_idx
  on public.image_bank using gin (
    to_tsvector(
      'simple',
      concat_ws(
        ' ',
        coalesce(search_text, ''),
        coalesce(display_name, ''),
        coalesce(canonical_name, ''),
        coalesce(brand, ''),
        coalesce(category, ''),
        coalesce(subcategory, ''),
        coalesce(pack_size, ''),
        coalesce(array_to_string(aliases, ' '), '')
      )
    )
  )
  where coalesce(is_active, true) = true;

create index if not exists image_bank_active_category_brand_idx
  on public.image_bank (category, brand)
  where coalesce(is_active, true) = true;

create index if not exists my_library_images_store_updated_idx
  on public.my_library_images (store_id, created_at desc);

create or replace function public.notify_cache_invalidation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform pg_notify(
    'cache_invalidation',
    jsonb_build_object(
      'schema', TG_TABLE_SCHEMA,
      'table', TG_TABLE_NAME,
      'operation', TG_OP,
      'occurred_at', now()
    )::text
  );

  return null;
end;
$$;

drop trigger if exists templates_cache_invalidation_notify on public.templates;
create trigger templates_cache_invalidation_notify
  after insert or update or delete on public.templates
  for each statement execute function public.notify_cache_invalidation();

drop trigger if exists image_bank_cache_invalidation_notify on public.image_bank;
create trigger image_bank_cache_invalidation_notify
  after insert or update or delete on public.image_bank
  for each statement execute function public.notify_cache_invalidation();

drop trigger if exists my_library_images_cache_invalidation_notify on public.my_library_images;
create trigger my_library_images_cache_invalidation_notify
  after insert or update or delete on public.my_library_images
  for each statement execute function public.notify_cache_invalidation();

analyze public.templates;
analyze public.image_bank;
analyze public.my_library_images;
