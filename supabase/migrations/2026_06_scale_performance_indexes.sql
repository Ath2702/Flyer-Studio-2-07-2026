-- ============================================================================
-- Scalability / performance indexes for multi-tenant load (500+ stores).
-- Every statement is additive and idempotent (IF NOT EXISTS) — safe to run on
-- an existing production database with zero downtime and no data change.
--
-- WHY: at low data volumes the database can scan whole tables and still feel
-- fast. As stores, products, baskets, flyers and usage rows grow, those scans
-- get linearly slower. These indexes let Postgres jump straight to the rows for
-- one store / one query instead of scanning everything.
-- ============================================================================

-- Enables index-backed ILIKE '%term%' searches (used by the image-bank search).
create extension if not exists pg_trgm;

-- --- Per-store filters (the hot path on almost every read) ------------------

-- Products are filtered by store on every inventory + editor query.
create index if not exists products_store_id_idx
  on products (store_id);

-- "My Flyers" lists a store's flyers, newest first; editor reads by store too.
create index if not exists flyers_store_id_updated_idx
  on flyers (store_id, updated_at desc);

-- Flyer version history is read per flyer.
create index if not exists flyer_versions_flyer_id_idx
  on flyer_versions (flyer_id);

-- Store library images are filtered by store.
create index if not exists my_library_images_store_id_idx
  on my_library_images (store_id);

-- POS tokens are looked up per store.
create index if not exists pos_api_tokens_store_id_idx
  on pos_api_tokens (store_id);

-- Store lookups by owner power RLS subqueries + entitlement/credit resolution.
create index if not exists stores_owner_id_idx
  on stores (owner_id);

-- --- Usage log (AI Lab daily/monthly caps + analytics) ----------------------
-- AI Lab counts today's generations / this month's images per store, filtered
-- by action and time. Without this index those counts scan the whole log.
create index if not exists usage_log_store_action_created_idx
  on usage_log (store_id, action, created_at desc);

-- --- Image bank search (large shared catalog, searched constantly) ----------
-- The search uses ILIKE '%term%' across these columns; trigram GIN indexes make
-- those substring searches index-backed instead of full-table scans.
create index if not exists image_bank_display_name_trgm
  on image_bank using gin (display_name gin_trgm_ops);
create index if not exists image_bank_canonical_name_trgm
  on image_bank using gin (canonical_name gin_trgm_ops);
create index if not exists image_bank_brand_trgm
  on image_bank using gin (brand gin_trgm_ops);

-- Faceted filters by exact category / brand.
create index if not exists image_bank_category_idx
  on image_bank (category);
create index if not exists image_bank_brand_idx
  on image_bank (brand);

-- Keep the planner's statistics fresh after adding indexes.
analyze products;
analyze flyers;
analyze usage_log;
analyze image_bank;
