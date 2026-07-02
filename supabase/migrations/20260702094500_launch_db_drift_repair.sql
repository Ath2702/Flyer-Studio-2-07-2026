-- Launch drift repair for production databases that missed part of the image-bank
-- public-read / product catalog migrations.
--
-- Verified symptom: anon requests to /api/image-bank/search and /api/image-bank/facets
-- can fail with 42501 "permission denied for table image_bank" even though the
-- application expects image_bank to be publicly readable and write-protected.
--
-- This migration is intentionally idempotent:
-- - keeps image_bank RLS enabled,
-- - recreates the public active-row SELECT policy,
-- - restores direct SELECT + RPC EXECUTE grants for anon/authenticated callers,
-- - keeps public writes revoked,
-- - reapplies forward-compatible product catalog columns observed missing on live.

begin;

alter table public.image_bank enable row level security;

drop policy if exists "public read image_bank" on public.image_bank;
create policy "public read image_bank"
  on public.image_bank
  for select
  to anon, authenticated
  using (coalesce(is_active, true) = true);

revoke insert, update, delete, truncate, references, trigger
  on table public.image_bank
  from anon, authenticated;

grant select on table public.image_bank to anon, authenticated;

grant execute on function public.search_product_images(
  text, text, text, text, text, integer, integer
) to anon, authenticated, service_role;

grant execute on function public.image_bank_facets()
  to anon, authenticated, service_role;

alter table public.products add column if not exists barcode text;
alter table public.products add column if not exists image_bank_id uuid references public.image_bank(id);
alter table public.products add column if not exists price_source text;
alter table public.products add column if not exists last_price_updated_at timestamptz;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.products'::regclass
      and conname = 'products_price_source_check'
  ) then
    alter table public.products
      add constraint products_price_source_check
      check (price_source is null or price_source in ('manual', 'import', 'catalog'));
  end if;
end;
$$;

create index if not exists products_store_barcode_idx
  on public.products (store_id, barcode)
  where barcode is not null;

create index if not exists products_image_bank_id_idx
  on public.products (image_bank_id)
  where image_bank_id is not null;

analyze public.image_bank;

commit;
