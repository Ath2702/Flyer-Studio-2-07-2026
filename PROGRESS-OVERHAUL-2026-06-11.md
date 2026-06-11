# Basket / Library / Editor overhaul — 2026-06-11

Multi-session overhaul of the Basket module, Library module, autocomplete UX,
flyer-editor side panel, product-edit modal, and confirm dialogs. Touches DB
schema, RLS policies, API surface, and a large number of editor components.

> This file is a separate addendum to `PROGRESS.md` so the long history there
> stays intact. Anyone joining mid-stream should read this first.

---

## 1. Database changes (SQL, applied manually in Supabase SQL editor)

```sql
-- 1) Unblock the shared image catalog for anon reads
alter table image_bank enable row level security;
create policy "public read image_bank" on image_bank for select using (true);

-- 2) Create baskets schema (idempotent — safe to re-run)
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

-- 3) Backfill stores for legacy auth users that signed up before stores RLS
insert into stores (owner_id, name)
select id, coalesce(raw_user_meta_data->>'store_name', split_part(email, '@', 1), 'My Store')
from auth.users u
where not exists (select 1 from stores s where s.owner_id = u.id);
```

---

## 2. Basket module — what shipped

### Caps & limits
- `MAX_BASKETS_PER_STORE = 20` (unchanged).
- `MAX_ITEMS_PER_BASKET = 15` (lowered from 20).
- Server enforces both: POST /api/baskets returns 403 at 20 baskets, POST /api/baskets/[id]/items returns 403 at 15 items.

### Type extensions ([lib/baskets.ts](shelfsnap/lib/baskets.ts))
- `Basket` gained `preview_image_url: string | null`.
- `BasketSummary` gained `item_count: number` AND `item_image_urls: string[]`.

### API
| Route | Behavior |
| --- | --- |
| `GET /api/baskets` | Returns each basket with `item_image_urls[]` sorted by `position`. Used by the dashboard collage. |
| `POST /api/baskets` | Auto-derives `preview_image_url` from first item with an image. **Auto-creates a `stores` row** when the current auth user has none (rather than 404'ing) — name = `user_metadata.store_name` → email prefix → `"My Store"`. |
| `PUT /api/baskets/[id]` | Re-derives `preview_image_url` on update. |
| `POST /api/baskets/[id]/items` *(NEW)* | Append a single item, enforcing the 15-cap with a descriptive 403 message. Auto-fills `preview_image_url` if it was null. |

### Basket editor ([components/baskets/BasketEditor.tsx](shelfsnap/components/baskets/BasketEditor.tsx))
- 3×5 grid (`grid-cols-2 sm:3 md:4 lg:5`) — all 15 slots visible at lg+ with no scrolling.
- Compact card: aspect-square image with hover "LOOKUP" badge + tiny ✕ remove button in corner.
- **Auto-save on back / unmount.** Back arrow is a `<button>` that awaits a silent save then routes to `/baskets`. A `useEffect` cleanup fires `fetch(..., { keepalive: true })` for sidebar nav, browser back, and `beforeunload`. Two refs guard duplicate-create: `persistedIdRef` flips POST→PUT after first persist; `lastSavedSerializedRef` skips re-saves when nothing changed.
- Header (back arrow + title + n/15 counter) lives **inside the editor** so the pages are thin shells.

### Product-name autocomplete ([components/baskets/ProductNameAutocomplete.tsx](shelfsnap/components/baskets/ProductNameAutocomplete.tsx) — NEW)
- Debounced 250ms input that hits `/api/image-bank/search`.
- **Opens upward** (`bottom-full mb-1`, `max-h-[360px]`) to show ~9 dense rows without clipping under the price/MRP/unit row below it.
- Merges client-side library matches (from `getLocalImages()`) **first**, tagged with a green "My Library" badge. Catalog rows backfill the remaining slots.
- Tokenized search ([app/api/image-bank/search/route.ts](shelfsnap/app/api/image-bank/search/route.ts)): query splits on any non-alphanumeric char, AND across tokens, OR over `display_name` / `brand`. `"parle g"`, `"parle-g"`, `"PARLE G"` all match `"Parle-G Glucose Biscuit"`.
- On pick: fills `display_name`, `image_url`, `price`, `mrp`, `image_bank_id`, and a regex-extracted `unit` (e.g. `"100g"`, `"1 kg"`, `"500 ml"`).

### Dashboard ([app/(app)/baskets/page.tsx](shelfsnap/app/(app)/baskets/page.tsx))
- Grid of cards (`sm:2 lg:3 2xl:4`).
- **Each tile renders a 3×5 collage** of the basket's product images, with dashed-placeholder boxes for empty slots. `n / 15` count badge floats top-right.
- Whole tile is a `<Link>` to `/baskets/[id]` plus an Open button and Delete (uses confirm dialog).

### Flyer editor integration
- `components/editor/panels/ChooseFromBasketsButton.tsx` (NEW) — mounted in `ProductsEditor` **above** "+ Add Single Product" (top priority).
- Opens a dialog with basket cards (preview image, name, item count). Sorted recent-first; top card tagged **"Recent"**.
- Click → confirm "Load `{name}`?" → loads into editor.
- `components/editor/panels/LoadBasketControl.tsx` is preserved for the grid/layout panel.
- Shared logic in [lib/load-basket-into-editor.ts](shelfsnap/lib/load-basket-into-editor.ts) (NEW) — converts basket items → products + states, rewrites `editor-store` zones, remembers basket.

### Side-panel slim-down ([components/editor/panels/ProductsEditor.tsx](shelfsnap/components/editor/panels/ProductsEditor.tsx))
Per-product card list **removed**. Panel is now:
1. Header (Products / Flyer products / n items)
2. **Choose from Baskets** button (first priority)
3. Price Tag Settings (Price / MRP / Offer Badge toggles + Badge type segmented)
4. Add Single Product (outline)

---

## 3. Library module — what shipped

> Library is **still localStorage-backed**. Supabase migration is the next planned task — see "Future work" below.

| Area | Change |
| --- | --- |
| [lib/image-storage.ts](shelfsnap/lib/image-storage.ts) | `LocalImage` extended with optional `brand`, `category`, `fmcg_category`. `FMCG_CATEGORIES` constant with 9 buckets (Snacks, Beverages, Dairy, Bakery, Grocery & Staples, Personal Care, Household, Frozen Foods, Other). `updateLocalImage` accepts the new patch keys. |
| [app/(app)/library/page.tsx](shelfsnap/app/(app)/library/page.tsx) | Filter bar: text search + Category dropdown + Brand dropdown + FMCG dropdown + Clear + `n of total`. Per-card editable fields: name, brand, category, FMCG select. Drag-drop + Ctrl+V preserved. |
| [components/library/AddToBasketMenu.tsx](shelfsnap/components/library/AddToBasketMenu.tsx) (NEW) | Hover overlay on library card. Popover lists all baskets with `n/15` count; full baskets are disabled (`opacity-50` + "FULL" label). Pushes via `POST /api/baskets/[id]/items`. |
| Autocomplete sync | `ProductNameAutocomplete` queries `getLocalImages()` directly so library items become searchable instantly in the basket editor. User-scoped — never visible to other tenants. |

---

## 4. Confirm dialog ([components/common/ConfirmDialogProvider.tsx](shelfsnap/components/common/ConfirmDialogProvider.tsx) — NEW)

Replaces all `window.confirm()` calls with a styled `AlertDialog`.

- Context provider mounted in `AppShell` ([components/app/AppNav.tsx](shelfsnap/components/app/AppNav.tsx)).
- `useConfirm()` hook returns imperative `confirm({ title, description, confirmText, cancelText, variant })` → `Promise<boolean>`.
- Wired into: basket delete, basket-load replace-products warning (in both `ChooseFromBasketsButton` and `LoadBasketControl`).

---

## 5. Flyer canvas — product card rendering

| File | Change |
| --- | --- |
| [components/editor/canvas/ProductCard.tsx](shelfsnap/components/editor/canvas/ProductCard.tsx) | Image wrapper: removed padding. `SafeProductImage` uses `h-full w-full object-contain` to fill the grid cell edge-to-edge — matches the reference imagery (products fill their squares). |
| [components/editor/canvas/ProductGridZone.tsx:500](shelfsnap/components/editor/canvas/ProductGridZone.tsx:500) | Hardened: `imageScale={(productGrid.imageScale ?? 1) * ((state.image_scale ?? 100) / 100) \|\| 1}`. Prevents `scale(NaN)` / `scale(0)` from making images invisible when toggling Show Price or switching to Marathi. |

---

## 6. Edit Product modal redesign ([components/editor/product/EditProductModal.tsx](shelfsnap/components/editor/product/EditProductModal.tsx))

Rewritten to match the polished spec design.

**Left column (~42%)** — Live Preview (220×320, dashed primary border), **Image Scale** slider directly below, then Product Name / Sale price / MRP / Unit fields under it.

**Right column (~58%)** — color-coded panels:
- **Visibility Settings** (white/gray) — horizontal switches: Price, MRP Label, Offer Badge.
- **Offer Badge Settings** (blue) — `RadioGroup` with Percentage / SAVE / Custom, conditional helper text, MRP-required warning, Offer Badge Size slider.
- **Pricing Container Settings** (amber) — style override Select + size slider.
- **Product Name Settings** (emerald) — font-size slider.
- **Advanced** — collapsed `<details>`: Image X/Y offsets, Card background color, transparency, reset.
- **Danger Zone** (red) — Remove from Flyer (internal `AlertDialog` confirm).

---

## 7. Files changed in this overhaul

```
components/baskets/BasketEditor.tsx
components/baskets/ProductNameAutocomplete.tsx          (new)
components/common/ConfirmDialogProvider.tsx             (new)
components/editor/canvas/ProductCard.tsx
components/editor/canvas/ProductGridZone.tsx
components/editor/panels/ChooseFromBasketsButton.tsx    (new)
components/editor/panels/LoadBasketControl.tsx
components/editor/panels/ProductsEditor.tsx             (rewritten)
components/editor/product/EditProductModal.tsx          (rewritten)
components/library/AddToBasketMenu.tsx                  (new)
components/app/AppNav.tsx
app/(app)/baskets/page.tsx
app/(app)/baskets/new/page.tsx
app/(app)/baskets/[id]/page.tsx
app/(app)/library/page.tsx
app/api/baskets/route.ts
app/api/baskets/[id]/route.ts
app/api/baskets/[id]/items/route.ts                     (new)
app/api/image-bank/search/route.ts
lib/baskets.ts
lib/basket-storage.ts
lib/image-bank-api.ts
lib/image-storage.ts
lib/load-basket-into-editor.ts                          (new)
supabase/migrations/2026_06_add_baskets.sql
```

---

## 8. Future / open work

### Library → Supabase migration (NEXT)
Today library lives in `localStorage` (data URLs), so it's per-device and unshareable. Production-grade plan:
1. SQL: add `brand text`, `fmcg_category text` columns to `my_library_images` (table already exists with `category`).
2. Create `library-images` storage bucket in Supabase Dashboard (manual step). Per-user RLS policy on the bucket.
3. `POST /api/library` — accepts base64 body, uploads to storage, inserts row.
4. `GET /api/library` — returns the user's library (joined to current store).
5. `PATCH /api/library/[id]`, `DELETE /api/library/[id]`.
6. Client `useLibraryImages()` hook replaces `useLocalImages()`.
7. Autocomplete fetches `/api/library/search` instead of `getLocalImages()`.
8. One-time client-side migration: on first load of new library page, push any localStorage entries to the server.

### Known follow-ups
- **`SUPABASE_SERVICE_ROLE_KEY` in `.env.local` was rotated** at some point — direct probes during diagnostics returned 401 with the key in env. Replace it from the Supabase Dashboard if any server-side route ever needs service-role access.
- **Marathi color regression** reported alongside the image-disappear bug appears to be a side-effect of the same `scale(NaN)` issue and should be resolved by the `imageScale` guard. If it reappears in isolation, the next place to look is `normalizePricingSettings` in `lib/discount.ts` (where `price_badge_color` falls back to default if both `settings` and `legacyGrid` lose the color).
- **`ProductLookupDialog` modal density** — earlier the user asked for the lookup modal's product grid to be denser (6 cols + category chips). Not yet done; the new autocomplete on basket name + the library upgrades have largely replaced that workflow, but it could still be worth tightening.

---

## 8b. Image bank full-catalog access (Library + Product Lookup)

The app was capped at the first 40 rows of `image_bank` (1,589 rows total).

| File | Change |
| --- | --- |
| [app/api/image-bank/search/route.ts](shelfsnap/app/api/image-bank/search/route.ts) | `limit` default 40→60 (MAX 200), added `offset` via `.range()`, added `category`/`brand` `.eq()` filters, search now spans display_name + canonical_name + brand + category + aliases (`cs` per token). PGRST103 (range past end) returns an empty page instead of 500. |
| [app/api/image-bank/facets/route.ts](shelfsnap/app/api/image-bank/facets/route.ts) | NEW — distinct categories/brands + exact total from the whole table, for filter dropdowns. |
| [lib/image-bank-api.ts](shelfsnap/lib/image-bank-api.ts) | `searchImageBank` accepts `string \| {q, category, brand, offset, limit}` (string form kept for basket autocomplete). Added `fetchImageBankFacets`, `IMAGE_BANK_PAGE_SIZE = 60`, `categoryLabel()` slug mapper (tea-coffee → Tea & Coffee, …). |
| [app/(app)/library/page.tsx](<shelfsnap/app/(app)/library/page.tsx>) | Server-side pagination ("Showing 60 of 1589" + Load More), DB-driven category chips + brand dropdown (254 brands), View-by select (Grid/Category/Brand/Product, default Category) with Category → Brand → product grouped headers, tab counts use DB total, Needs Details shows "All images are organized." when clean. |
| [components/product-lookup/ProductLookupDialog.tsx](shelfsnap/components/product-lookup/ProductLookupDialog.tsx) | Search tab: "Showing X of Y results" + Load More appending pages of 60. |

Browser-verified (temp routes, since /library is auth-gated): count 1589, Load More 60→120, search "tata" → 28 hits, Oil & Ghee → 74, brand Amul → 36, lookup 120/1589 after one Load More. Build passes.

---

## 9. Build / type-check status

- `npx tsc --noEmit` — clean as of this commit.
- Tests not run in this overhaul (manual UI verification used).
