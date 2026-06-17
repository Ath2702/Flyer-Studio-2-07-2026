-- Inventory-first price memory.
--
-- The store inventory lives in the existing `products` table, which already
-- carries sale_price, regular_price (MRP), unit, sku and category. These extra
-- nullable columns track how/when a price was last set and link an inventory
-- row to an image-bank entry, so a price entered once can be auto-filled the
-- next time the product is added to a basket.
--
-- The current MVP remembers prices client-side (localStorage) on the Inventory
-- page; these columns keep the schema forward-compatible for when inventory is
-- synced to Supabase.

alter table products add column if not exists barcode text;
alter table products add column if not exists image_bank_id uuid references image_bank(id);
alter table products add column if not exists price_source text
  check (price_source in ('manual', 'import', 'catalog'));
alter table products add column if not exists last_price_updated_at timestamptz;

create index if not exists products_store_barcode_idx on products (store_id, barcode) where barcode is not null;
