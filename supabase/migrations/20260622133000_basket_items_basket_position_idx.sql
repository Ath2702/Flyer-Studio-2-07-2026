-- Composite index for the basket item read path.
--
-- Every basket/studio load runs:
--   select ... from basket_items where basket_id = ? order by position asc
-- There is a unique partial index on (basket_id, image_bank_id) but no index that
-- covers (basket_id, position), so that read filters by basket_id and then sorts.
-- This composite lets Postgres satisfy the filter AND the order from one index.
--
-- Additive + idempotent + reversible (drop index to undo). Low write cost: baskets
-- cap at 15 items, so the index stays tiny per tenant.
create index if not exists basket_items_basket_id_position_idx
  on public.basket_items (basket_id, position);

analyze public.basket_items;
