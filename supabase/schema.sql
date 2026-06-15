create extension if not exists pgcrypto;

create table if not exists stores (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz default now(),
  owner_id uuid references auth.users not null,
  name text not null,
  name_mr text,
  tagline text,
  tagline_mr text,
  logo_url text,
  brand_primary_color text default '#E11D2A',
  brand_accent_color text default '#FFD700',
  whatsapp_number text,
  address text,
  address_mr text,
  currency text default 'INR',
  price_code text,
  default_paper_size text default 'A4',
  default_language text default 'en' check (default_language in ('en', 'mr'))
);

create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz default now(),
  store_id uuid references stores on delete cascade not null,
  name text not null,
  name_mr text,
  sku text,
  category text,
  category_mr text,
  regular_price numeric(10,2),
  sale_price numeric(10,2) not null,
  unit text,
  unit_mr text,
  image_url text,
  is_custom_image boolean default false,
  image_source text,
  updated_at timestamptz default now()
);

create index if not exists products_name_fts on products using gin (to_tsvector('english', name));
create unique index if not exists products_store_sku_unique on products (store_id, sku) where sku is not null;

create table if not exists image_bank (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz default now(),
  canonical_name text not null,
  display_name text not null,
  category text,
  image_url text not null,
  aliases text[],
  brand text,
  variants jsonb
);

create index if not exists image_bank_name_fts on image_bank using gin (to_tsvector('english', canonical_name));
create index if not exists image_bank_aliases_gin on image_bank using gin (aliases);

create table if not exists my_library_images (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz default now(),
  store_id uuid references stores on delete cascade not null,
  display_name text not null,
  name_mr text,
  image_url text not null,
  original_url text,
  is_bg_removed boolean default false,
  category text
);

create table if not exists templates (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz default now(),
  slug text unique not null,
  name text not null,
  description text,
  preview_image_url text,
  category text not null,
  campaign_type text,
  campaign_label text,
  primary_product_category text,
  product_categories text[] default '{}',
  occasion_key text,
  occasion_label text,
  tags text[],
  product_slots integer not null,
  supports_grid_edit boolean default true,
  is_pro boolean default false,
  badges text[],
  sort_order integer default 0
);

create table if not exists flyers (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz default now(),
  store_id uuid references stores on delete cascade not null,
  template_id uuid references templates not null,
  title text,
  valid_from date,
  valid_to date,
  paper_size text default 'A4',
  primary_color text,
  accent_color text,
  price_text_color text default '#FFFFFF',
  mrp_text_color text default '#000000',
  price_container_hue integer default 0,
  mrp_container_hue integer default 0,
  pricing_container_size_pct integer default 0,
  offer_badge_size_pct integer default 0,
  product_name_font_size_pct integer default 0,
  product_states jsonb not null default '[]',
  grid_layout jsonb,
  editable_text_overrides jsonb,
  header_image_url text,
  header_background_color text,
  show_date_container boolean default true,
  terms_background_color text default '#fbcd57',
  terms_background_image_url text,
  language text default 'en' check (language in ('en', 'mr')),
  copy_overrides jsonb default '{}',
  zones jsonb,
  png_url text,
  pdf_url text,
  last_exported_at timestamptz,
  last_downloaded_at timestamptz,
  last_shared_at timestamptz,
  last_printed_at timestamptz,
  last_export_format text,
  last_export_type text,
  export_count integer not null default 0,
  status text default 'draft',
  updated_at timestamptz default now()
);

create table if not exists flyer_versions (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz default now(),
  flyer_id uuid references flyers on delete cascade not null,
  snapshot jsonb not null,
  created_by uuid
);

create table if not exists usage_log (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz default now(),
  store_id uuid references stores on delete cascade not null,
  action text not null,
  metadata jsonb
);

create table if not exists pos_api_tokens (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz default now(),
  store_id uuid references stores on delete cascade not null,
  token_hash text not null,
  name text,
  last_used_at timestamptz
);

alter table stores enable row level security;
alter table products enable row level security;
alter table my_library_images enable row level security;
alter table flyers enable row level security;
alter table flyer_versions enable row level security;
alter table usage_log enable row level security;
alter table pos_api_tokens enable row level security;

create policy "owners read stores" on stores for select using (owner_id = auth.uid());
create policy "owners write stores" on stores for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "owners read products" on products for select using (exists (select 1 from stores where stores.id = products.store_id and stores.owner_id = auth.uid()));
create policy "owners write products" on products for all using (exists (select 1 from stores where stores.id = products.store_id and stores.owner_id = auth.uid())) with check (exists (select 1 from stores where stores.id = products.store_id and stores.owner_id = auth.uid()));

create policy "owners read library" on my_library_images for select using (exists (select 1 from stores where stores.id = my_library_images.store_id and stores.owner_id = auth.uid()));
create policy "owners write library" on my_library_images for all using (exists (select 1 from stores where stores.id = my_library_images.store_id and stores.owner_id = auth.uid())) with check (exists (select 1 from stores where stores.id = my_library_images.store_id and stores.owner_id = auth.uid()));

create policy "owners read flyers" on flyers for select using (exists (select 1 from stores where stores.id = flyers.store_id and stores.owner_id = auth.uid()));
create policy "owners write flyers" on flyers for all using (exists (select 1 from stores where stores.id = flyers.store_id and stores.owner_id = auth.uid())) with check (exists (select 1 from stores where stores.id = flyers.store_id and stores.owner_id = auth.uid()));

create policy "owners read flyer versions" on flyer_versions for select using (exists (select 1 from flyers join stores on stores.id = flyers.store_id where flyers.id = flyer_versions.flyer_id and stores.owner_id = auth.uid()));
create policy "owners write flyer versions" on flyer_versions for all using (exists (select 1 from flyers join stores on stores.id = flyers.store_id where flyers.id = flyer_versions.flyer_id and stores.owner_id = auth.uid())) with check (exists (select 1 from flyers join stores on stores.id = flyers.store_id where flyers.id = flyer_versions.flyer_id and stores.owner_id = auth.uid()));

create policy "owners read usage" on usage_log for select using (exists (select 1 from stores where stores.id = usage_log.store_id and stores.owner_id = auth.uid()));
create policy "owners write usage" on usage_log for all using (exists (select 1 from stores where stores.id = usage_log.store_id and stores.owner_id = auth.uid())) with check (exists (select 1 from stores where stores.id = usage_log.store_id and stores.owner_id = auth.uid()));

create policy "owners read pos tokens" on pos_api_tokens for select using (exists (select 1 from stores where stores.id = pos_api_tokens.store_id and stores.owner_id = auth.uid()));
create policy "owners write pos tokens" on pos_api_tokens for all using (exists (select 1 from stores where stores.id = pos_api_tokens.store_id and stores.owner_id = auth.uid())) with check (exists (select 1 from stores where stores.id = pos_api_tokens.store_id and stores.owner_id = auth.uid()));

-- Storage buckets to create in Supabase UI:
-- image-bank public read, store-uploads auth read, flyers-generated public read, header-images public read.
