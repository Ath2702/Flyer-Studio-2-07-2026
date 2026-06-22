-- Performance audit: image-bank text search.
--
-- Measured before this migration (live Data API, 7 runs, service role):
--   search_product_images('dahi', ...) median ~431 ms
--   search_product_images('TATA', ...) median ~389 ms
--   search_product_images('amul', ...) median ~394 ms
-- Category-only, basket, template, and flyer reads were materially faster
-- (~30-65 ms median), so this migration intentionally avoids unrelated
-- indexes that would only add write overhead.
--
-- Existing migrations already add:
--   image_bank_search_text_trgm_idx on search_text gin_trgm_ops
--   image_bank_search_vector_idx on to_tsvector('simple', coalesce(search_text, ''))
--
-- The search RPC filters with:
--   coalesce(ib.search_text, '') % qp.raw_q
--
-- A plain column trigram index on search_text does not exactly match that
-- expression. This focused partial expression index gives Postgres an index
-- candidate for the slow text-search predicate while keeping the index smaller
-- by excluding inactive image-bank rows.
create extension if not exists pg_trgm;

create index if not exists image_bank_active_search_text_coalesce_trgm_idx
  on public.image_bank using gin ((coalesce(search_text, '')) gin_trgm_ops)
  where coalesce(is_active, true) = true;

analyze public.image_bank;
