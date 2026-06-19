-- Supabase/PostgREST upsert with `onConflict: "store_id,sku"` needs a full
-- unique index that exactly matches the conflict target. The old partial index
-- guarded non-null SKUs but could not be used by ON CONFLICT.
drop index if exists products_store_sku_unique;

create unique index if not exists products_store_sku_unique
  on products (store_id, sku);
