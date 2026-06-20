-- Product catalog search layer for Image Library + Basket picker.
-- Additive/idempotent: extends existing image_bank and basket_items tables only.

create extension if not exists pg_trgm;

alter table public.image_bank add column if not exists subcategory text;
alter table public.image_bank add column if not exists pack_size text;
alter table public.image_bank add column if not exists source text;
alter table public.image_bank add column if not exists thumb_url text;
alter table public.image_bank add column if not exists needs_details boolean default false;
alter table public.image_bank add column if not exists popularity_score integer default 0;
alter table public.image_bank add column if not exists quality_score integer default 0;
alter table public.image_bank add column if not exists is_active boolean default true;
alter table public.image_bank add column if not exists search_text text;
alter table public.image_bank add column if not exists updated_at timestamptz default now();

alter table public.image_bank alter column source set default 'system';
alter table public.image_bank alter column needs_details set default false;
alter table public.image_bank alter column popularity_score set default 0;
alter table public.image_bank alter column quality_score set default 0;
alter table public.image_bank alter column is_active set default true;
alter table public.image_bank alter column updated_at set default now();

update public.image_bank
set
  source = coalesce(nullif(btrim(source), ''), 'system'),
  needs_details = coalesce(needs_details, false),
  popularity_score = case
    when coalesce(popularity_score, 0) = 0 and coalesce(quality_score, 0) > 0 then quality_score
    else coalesce(popularity_score, 0)
  end,
  quality_score = coalesce(quality_score, 0),
  is_active = coalesce(is_active, true),
  updated_at = coalesce(updated_at, created_at, now());

create or replace function public.image_bank_compose_search_text(
  display_name text,
  canonical_name text,
  brand text,
  category text,
  subcategory text,
  pack_size text,
  aliases text[]
)
returns text
language sql
immutable
as $$
  select nullif(
    btrim(
      regexp_replace(
        concat_ws(
          ' ',
          display_name,
          canonical_name,
          brand,
          category,
          subcategory,
          pack_size,
          coalesce(array_to_string(aliases, ' '), '')
        ),
        '\s+',
        ' ',
        'g'
      )
    ),
    ''
  );
$$;

create or replace function public.image_bank_set_catalog_fields()
returns trigger
language plpgsql
as $$
begin
  new.source = coalesce(nullif(btrim(new.source), ''), 'system');
  new.needs_details = coalesce(new.needs_details, false);
  new.popularity_score = coalesce(new.popularity_score, coalesce(new.quality_score, 0), 0);
  new.quality_score = coalesce(new.quality_score, 0);
  new.is_active = coalesce(new.is_active, true);
  new.search_text = public.image_bank_compose_search_text(
    new.display_name,
    new.canonical_name,
    new.brand,
    new.category,
    new.subcategory,
    new.pack_size,
    new.aliases
  );
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists image_bank_set_catalog_fields on public.image_bank;
create trigger image_bank_set_catalog_fields
  before insert or update on public.image_bank
  for each row execute function public.image_bank_set_catalog_fields();

update public.image_bank
set search_text = public.image_bank_compose_search_text(
  display_name,
  canonical_name,
  brand,
  category,
  subcategory,
  pack_size,
  aliases
)
where search_text is null or btrim(search_text) = '';

create index if not exists image_bank_category_idx
  on public.image_bank (category);
create index if not exists image_bank_brand_idx
  on public.image_bank (brand);
create index if not exists image_bank_source_idx
  on public.image_bank (source);
create index if not exists image_bank_is_active_idx
  on public.image_bank (is_active);
create index if not exists image_bank_popularity_idx
  on public.image_bank (popularity_score desc, created_at desc);
create index if not exists image_bank_active_category_popularity_idx
  on public.image_bank (category, popularity_score desc, created_at desc)
  where is_active = true;
create index if not exists image_bank_active_source_popularity_idx
  on public.image_bank (source, popularity_score desc, created_at desc)
  where is_active = true;
create index if not exists image_bank_search_text_trgm_idx
  on public.image_bank using gin (search_text gin_trgm_ops);
create index if not exists image_bank_search_vector_idx
  on public.image_bank using gin (to_tsvector('simple', coalesce(search_text, '')));

alter table public.basket_items add column if not exists brand text;
alter table public.basket_items add column if not exists category text;
alter table public.basket_items add column if not exists thumb_url text;
alter table public.basket_items add column if not exists source text default 'library';
alter table public.basket_items add column if not exists needs_details boolean default false;
alter table public.basket_items add column if not exists updated_at timestamptz default now();

alter table public.basket_items alter column source set default 'library';
alter table public.basket_items alter column needs_details set default false;
alter table public.basket_items alter column updated_at set default now();

update public.basket_items
set
  source = coalesce(nullif(btrim(source), ''), case when image_bank_id is null then 'upload' else 'library' end),
  needs_details = coalesce(needs_details, price is null or mrp is null or unit is null),
  updated_at = coalesce(updated_at, now());

create index if not exists basket_items_image_bank_id_idx
  on public.basket_items (image_bank_id)
  where image_bank_id is not null;

do $$
begin
  if not exists (
    select 1
    from pg_indexes
    where schemaname = 'public'
      and indexname = 'basket_items_unique_image_bank_per_basket_idx'
  ) then
    if not exists (
      select 1
      from public.basket_items
      where image_bank_id is not null
      group by basket_id, image_bank_id
      having count(*) > 1
    ) then
      create unique index basket_items_unique_image_bank_per_basket_idx
        on public.basket_items (basket_id, image_bank_id)
        where image_bank_id is not null;
    else
      raise notice 'Skipped basket_items_unique_image_bank_per_basket_idx because duplicate historical rows exist.';
    end if;
  end if;
end;
$$;

create or replace function public.basket_items_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  new.source = coalesce(nullif(btrim(new.source), ''), case when new.image_bank_id is null then 'upload' else 'library' end);
  new.needs_details = coalesce(new.needs_details, false) or new.price is null or new.mrp is null or new.unit is null;
  return new;
end;
$$;

drop trigger if exists basket_items_set_updated_at on public.basket_items;
create trigger basket_items_set_updated_at
  before insert or update on public.basket_items
  for each row execute function public.basket_items_touch_updated_at();

create or replace function search_product_images(
  q text default null,
  filter_category text default null,
  filter_brand text default null,
  filter_source text default null,
  sort_mode text default 'branded_first',
  page_limit integer default 48,
  page_offset integer default 0
)
returns table (
  id uuid,
  created_at timestamptz,
  canonical_name text,
  display_name text,
  brand text,
  category text,
  subcategory text,
  pack_size text,
  image_url text,
  thumb_url text,
  aliases text[],
  variants jsonb,
  quality_score integer,
  source text,
  needs_details boolean,
  popularity_score integer,
  total_count bigint
)
language sql
stable
security invoker
set search_path = public
as $$
  with params as (
    select
      nullif(btrim(q), '') as raw_q,
      nullif(btrim(filter_category), '') as category_filter,
      nullif(btrim(filter_brand), '') as brand_filter,
      nullif(btrim(filter_source), '') as source_filter,
      coalesce(nullif(btrim(sort_mode), ''), 'branded_first') as requested_sort,
      least(greatest(coalesce(page_limit, 48), 1), 60) as bounded_limit,
      greatest(coalesce(page_offset, 0), 0) as bounded_offset
  ),
  query_params as (
    select
      *,
      case when raw_q is not null and length(raw_q) >= 2
        then websearch_to_tsquery('simple', raw_q)
        else null
      end as ts_query
    from params
  ),
  filtered as (
    select
      ib.id,
      ib.created_at,
      ib.canonical_name,
      ib.display_name,
      ib.brand,
      ib.category,
      ib.subcategory,
      ib.pack_size,
      ib.image_url,
      ib.thumb_url,
      ib.aliases,
      ib.variants,
      coalesce(ib.quality_score, 0) as quality_score,
      coalesce(ib.source, 'system') as source,
      coalesce(ib.needs_details, false) as needs_details,
      coalesce(ib.popularity_score, 0) as popularity_score,
      qp.requested_sort,
      qp.bounded_limit,
      qp.bounded_offset,
      case when qp.ts_query is not null
        then ts_rank(to_tsvector('simple', coalesce(ib.search_text, '')), qp.ts_query)
        else 0
      end as fts_rank,
      case when qp.raw_q is not null and length(qp.raw_q) >= 2
        then greatest(
          similarity(coalesce(ib.search_text, ''), qp.raw_q),
          similarity(coalesce(ib.display_name, ''), qp.raw_q),
          similarity(coalesce(ib.brand, ''), qp.raw_q)
        )
        else 0
      end as trigram_rank
    from public.image_bank ib
    cross join query_params qp
    where coalesce(ib.is_active, true) = true
      and (qp.category_filter is null or ib.category = qp.category_filter)
      and (qp.brand_filter is null or ib.brand = qp.brand_filter)
      and (
        qp.source_filter is null
        or qp.source_filter = 'all'
        or coalesce(ib.source, 'system') = qp.source_filter
      )
      and (
        qp.ts_query is null
        or to_tsvector('simple', coalesce(ib.search_text, '')) @@ qp.ts_query
        or coalesce(ib.search_text, '') % qp.raw_q
        or ib.display_name ilike '%' || qp.raw_q || '%'
        or ib.canonical_name ilike '%' || qp.raw_q || '%'
        or ib.brand ilike '%' || qp.raw_q || '%'
        or ib.category ilike '%' || qp.raw_q || '%'
      )
  ),
  counted as (
    select filtered.*, count(*) over() as total_count
    from filtered
  )
  select
    counted.id,
    counted.created_at,
    counted.canonical_name,
    counted.display_name,
    counted.brand,
    counted.category,
    counted.subcategory,
    counted.pack_size,
    counted.image_url,
    counted.thumb_url,
    counted.aliases,
    counted.variants,
    counted.quality_score,
    counted.source,
    counted.needs_details,
    counted.popularity_score,
    counted.total_count
  from counted
  order by
    case when counted.requested_sort = 'name_az' then lower(counted.display_name) end asc nulls last,
    case when counted.requested_sort = 'newest' then counted.created_at end desc nulls last,
    case when counted.requested_sort = 'popular' then counted.popularity_score end desc nulls last,
    case when counted.requested_sort = 'branded_first' then
      case when nullif(btrim(coalesce(counted.brand, '')), '') is null then 1 else 0 end
    end asc nulls last,
    (counted.fts_rank * 4 + counted.trigram_rank * 2) desc,
    counted.popularity_score desc,
    counted.quality_score desc,
    lower(counted.display_name) asc,
    counted.id asc
  limit (select bounded_limit from params)
  offset (select bounded_offset from params);
$$;

grant execute on function public.search_product_images(
  text,
  text,
  text,
  text,
  text,
  integer,
  integer
) to anon, authenticated, service_role;

analyze public.image_bank;
analyze public.basket_items;
