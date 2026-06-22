-- Image-bank filter facets as a SQL aggregate.
--
-- WHY: /api/image-bank/facets previously selected up to 10,000 (category, brand)
-- rows and de-duplicated them in Next.js route code. As the shared catalog grows
-- that transfers a lot of rows on every dropdown load. This RPC computes the
-- distinct categories/brands (with counts) and the active total entirely in
-- Postgres and returns three small values.
--
-- Additive + idempotent: creates one function, changes no data. Safe to run on an
-- existing production database. The route falls back to the old bounded read when
-- this function is absent, so deploying the code before the migration is safe too.

create or replace function public.image_bank_facets()
returns table (
  categories jsonb,
  brands jsonb,
  total bigint
)
language sql
stable
security invoker
set search_path = public
as $$
  with active as (
    select category, brand
    from public.image_bank
    where coalesce(is_active, true) = true
  ),
  category_counts as (
    select btrim(category) as value, count(*) as cnt
    from active
    where category is not null and btrim(category) <> ''
    group by btrim(category)
  ),
  brand_counts as (
    select btrim(brand) as value, count(*) as cnt
    from active
    where brand is not null and btrim(brand) <> ''
    group by btrim(brand)
  )
  select
    coalesce(
      (
        select jsonb_agg(jsonb_build_object('value', value, 'count', cnt) order by value)
        from category_counts
      ),
      '[]'::jsonb
    ) as categories,
    coalesce(
      (
        select jsonb_agg(jsonb_build_object('value', value, 'count', cnt) order by value)
        from brand_counts
      ),
      '[]'::jsonb
    ) as brands,
    (select count(*) from active) as total;
$$;

grant execute on function public.image_bank_facets() to anon, authenticated, service_role;

analyze public.image_bank;
