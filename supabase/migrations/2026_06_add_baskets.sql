-- Baskets: saved product lists store owners can reuse across flyers.
-- Limit of 20 baskets per store is enforced at the API layer.

create table if not exists baskets (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id) on delete cascade,
  name text not null,
  preview_image_url text,
  created_at timestamptz not null default now()
);

alter table baskets add column if not exists preview_image_url text;

create index if not exists baskets_store_id_idx on baskets (store_id, created_at desc);

create table if not exists basket_items (
  id uuid primary key default gen_random_uuid(),
  basket_id uuid not null references baskets(id) on delete cascade,
  position integer not null default 0,
  product_name text not null,
  price numeric,
  mrp numeric,
  unit text,
  image_url text,
  image_bank_id uuid references image_bank(id)
);

create index if not exists basket_items_basket_id_idx on basket_items (basket_id, position);

alter table baskets enable row level security;
alter table basket_items enable row level security;

drop policy if exists "owners read baskets" on baskets;
drop policy if exists "owners write baskets" on baskets;
drop policy if exists "owners read basket items" on basket_items;
drop policy if exists "owners write basket items" on basket_items;

create policy "owners read baskets" on baskets for select
  using (exists (select 1 from stores where stores.id = baskets.store_id and stores.owner_id = auth.uid()));
create policy "owners write baskets" on baskets for all
  using (exists (select 1 from stores where stores.id = baskets.store_id and stores.owner_id = auth.uid()))
  with check (exists (select 1 from stores where stores.id = baskets.store_id and stores.owner_id = auth.uid()));

create policy "owners read basket items" on basket_items for select
  using (exists (
    select 1 from baskets
    join stores on stores.id = baskets.store_id
    where baskets.id = basket_items.basket_id and stores.owner_id = auth.uid()
  ));
create policy "owners write basket items" on basket_items for all
  using (exists (
    select 1 from baskets
    join stores on stores.id = baskets.store_id
    where baskets.id = basket_items.basket_id and stores.owner_id = auth.uid()
  ))
  with check (exists (
    select 1 from baskets
    join stores on stores.id = baskets.store_id
    where baskets.id = basket_items.basket_id and stores.owner_id = auth.uid()
  ));
