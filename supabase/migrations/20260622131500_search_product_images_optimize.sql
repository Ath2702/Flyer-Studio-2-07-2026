-- Optimize search_product_images text matching (drop-in, same 7-arg signature).
--
-- WHY (measured ~359-367 ms for 'dahi'/'tata' on live before this change):
-- the previous WHERE matched text with this OR:
--     coalesce(search_text,'') % q              -- fuzzy (trigram), indexable
--     or display_name  ilike '%q%'              -- redundant: search_text already
--     or canonical_name ilike '%q%'             --   concatenates these fields
--     or brand         ilike '%q%'              --   (indexed, but redundant)
--     or category      ilike '%q%'              -- NOT indexable -> forces the
--                                               --   planner to evaluate every
--                                               --   active row, defeating the
--                                               --   trigram index for the whole OR
-- search_text is composed (see image_bank_compose_search_text) from
-- display_name + canonical_name + brand + category + subcategory + pack_size +
-- aliases, so a substring/fuzzy match against search_text already covers every
-- per-column branch. We therefore collapse the text predicate to search_text only:
--     ts_query @@ tsvector(search_text)         -- word relevance (existing GIN)
--     or coalesce(search_text,'') % q           -- typo/fuzzy (coalesce trgm GIN)
--     or coalesce(search_text,'') ilike '%q%'   -- substring (same coalesce trgm GIN)
-- This keeps fuzzy + substring + word matching (no loss of recall) while removing
-- the non-indexable per-row category ILIKE, so the partial index
-- image_bank_active_search_text_coalesce_trgm_idx can drive the scan.
--
-- Ranking, sort order, pagination and total_count are intentionally unchanged so
-- result quality/order is identical. Additive + reversible: re-applying
-- 20260619051607_product_catalog_search_rpc.sql restores the previous body.

create extension if not exists pg_trgm;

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
        or coalesce(ib.search_text, '') ilike '%' || qp.raw_q || '%'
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
  text, text, text, text, text, integer, integer
) to anon, authenticated, service_role;

analyze public.image_bank;
