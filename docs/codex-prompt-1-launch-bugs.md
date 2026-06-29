# Codex Prompt 1 — Critical launch bugs (basket page, bg-remover, slow studio open, palette/grid sync)

Paste this entire file as the Codex task. Self-contained. **Launch is in 2 days; treat as critical.**

---

## Project context (read first — non-negotiable)

- Stack: Next.js **14.2.35** (PINNED — never bump to 15 or 16). React 18. Tailwind. Zustand for editor state. Supabase backend. Vercel deploy. `shelfsnap/` subfolder is the app root.
- **Forbidden dependencies**: `motion`, `framer-motion`, `locomotive-scroll`, `lenis`, `node-vibrant`. Use plain React + CSS/Tailwind transitions only. Interns keep re-introducing these — reject any PR that adds them.
- Branch to work on: `safe/editor-polish-plus-bg-removal` (now == `main`).
- Always log changes to `shelfsnap/PROGRESS.md` (newest-first) at the end of the session.
- Repo CLAUDE.md is in `shelfsnap/CLAUDE.md`. Read it.

---

## Bug 1 — Basket edit page throws "An unsupported type was passed to use()"

**File:** `app/(app)/baskets/[id]/page.tsx:10`

**Current code:**
```tsx
import { useEffect, useState, use } from "react"
// ...
export default function EditBasketPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params)
  // ... uses resolvedParams.id
```

**Root cause:** This is Next 15's async-params pattern. We're pinned to Next 14.2.35 where `params` is a plain object, not a Promise. This came in via a recent merge from `main` (Premium UI intern was working against Next 15).

**Fix:**
```tsx
import { useEffect, useState } from "react"
// remove `use` import
export default function EditBasketPage({ params }: { params: { id: string } }) {
  // use params.id directly throughout; delete resolvedParams entirely
```

Update the `useEffect` dep array from `[resolvedParams.id]` to `[params.id]`.

**Acceptance:**
- Navigating to `/baskets/<uuid>` no longer throws
- `npx tsc --noEmit` clean
- Existing test `app/(app)/baskets/[id]/page.test.tsx` (if any) still passes

---

## Bug 2 — Background-remover button missing in editor & inventory

**Files:**
- `components/editor/product/EditProductModal.tsx:464` — current bg-remove button is gated on `(activeDraft.override?.custom_image_url || activeDraft.custom_image_url)`. So it ONLY shows after the user has already uploaded a custom image. **Users expect to remove background on the DEFAULT product image too.**
- `components/inventory/ProductRow.tsx:48,106` — `removeBackground()` and the button ARE present in inventory. Verify it's actually visible/clickable in the live page.
- `lib/background-removal.ts` — wrapper that calls the local @imgly model.

**Fix scope:**

1. In `EditProductModal`, drop the conditional gate. Show "Remove background" button **whenever there is any product image to operate on** (`activeDraft.override?.custom_image_url || activeDraft.custom_image_url || baseProduct.image_url`). When run on the catalog image, it should save the bg-removed version as a `custom_image_url` override on this product card (not modify the catalog row).
2. Verify inventory `ProductRow` actually renders the button. If a recent CSS/grid change is hiding it, fix the layout. Add a Playwright test:
   ```ts
   test("inventory ProductRow shows Remove background button", async ({ page }) => {
     await page.goto("/inventory")
     await expect(page.getByRole("button", { name: "Remove background" }).first()).toBeVisible()
   })
   ```
3. The `@imgly/background-removal` model loads from a CDN (per memory: `staticimgly.com`, not `static.imgly.com`). Verify `next.config.mjs` webpack config still has the CDN publicPath set correctly. If broken, the model hangs at 80% during the first removal.

**Acceptance:**
- Open any product in flyer editor → "Edit Product" → "Remove background" button is visible BEFORE uploading a custom image. Clicking it runs the model on the catalog image and stores result as override.
- Inventory page shows the bg-remove button per row, visible without scrolling.
- First bg-remove completes within 30 sec (cold load includes WASM download).
- Run `npx vitest run components/inventory/ProductRow.test.tsx components/editor/product/EditProductModal.test.tsx` — all pass.

---

## Bug 3 — Opening a template in the studio is slow (5–15 sec)

**Symptom:** clicking a template card on `/templates` → URL changes to `/studio/<slug>` → blank page → eventually editor appears.

**Likely contributors (investigate in order):**

1. **`/studio/<slug>` is a client-component-heavy page** at `app/(app)/studio/[slug]/page.tsx`. First paint is blocked by:
   - Zustand store hydration (`useEditorStore.init(...)`)
   - `getTemplateBySlug(slug)` — local lookup, fast
   - `getCustomerCardImageCandidates` resolving hero URLs
   - `HeroPaletteAutoSync` async pixel read + `/api/templates/palette-from-hero` round-trip
   - `loadBasketIntoEditor` if a basket flag is set
   - `FlyerEditorShell` initial mount triggers Supabase calls (account/status, flyer row create, etc.)

2. **`/api/flyers/create`** is hit synchronously before navigation per `components/templates-browser/TemplateCard.tsx:onPrimaryClick`. If that route is slow (Supabase round-trip + RLS + trial credit check), the template card click blocks ~1-3 sec.

3. **Sentry init on server components** can add 200-500ms to TTFB.

**Required fixes:**

A. **Make `/api/flyers/create` parallel-fire**, not block:
   - In `TemplateCard.handleOpen`, kick off `fetch("/api/flyers/create", ...)` AND `router.push("/studio/<slug>")` in parallel. Use the slug-route as the URL while the flyer-id is being created; once the API returns, `router.replace("/studio/<flyer-id>")` swaps to the UUID route.
   - The studio page must accept BOTH `/studio/<slug>` (template preview, no DB row yet) and `/studio/<uuid>` (loaded flyer) — it likely already does. Verify.

B. **Defer non-critical work in `FlyerEditorShell.useEffect`:**
   - `HeroPaletteAutoSync` should run AFTER first paint (wrap in `requestIdleCallback` with setTimeout fallback). Currently it's loaded as a sibling component → fine, but verify it's NOT blocking the canvas render.
   - Account-access status fetch should use the cached version from `lib/billing/account-access.ts` if available (was added 2026-06-29).
   - Any analytics / telemetry calls — defer with `requestIdleCallback`.

C. **Server-component the static parts of `/studio/[slug]`**:
   - The shell (sidebar nav, top bar with template name, save status indicator) can be RSC. Only the canvas + panels need client. Currently the whole page is `"use client"` → blocks streaming.
   - Move template metadata lookup (`getTemplateBySlug`) to a server component that resolves before the client bundle even loads.

D. **Add `<link rel="preconnect">`** to the Supabase host in `app/layout.tsx` so DNS+TLS happens during HTML parse.

E. **Bundle-size pass** — install `@next/bundle-analyzer`, find the heaviest editor chunks, code-split modals (`EditProductModal`, `ProductLookupDialog`) behind dynamic imports with `ssr: false`.

**Acceptance:**
- From cold cache, clicking a template card → canvas visible in **< 1.5 sec** on broadband desktop.
- Lighthouse LCP on `/studio/<slug>` (cold) < 2.5 sec.
- No regression in `npx vitest run` (1025/1027 expected pass).

---

## Bug 4 — Grid color / palette not applied to certain templates

**👉 SEE `docs/codex-prompt-3-palette-pipeline.md` — it's a dedicated, more detailed prompt for the full palette pipeline rebuild. Apply that one for this bug. The summary below is just orientation.**


**Symptom:** Open "Clean Today Confidence Every Day" template (purple hero). Footer renders as ORANGE/coral instead of a hero-derived color. Grid background also feels off.

**Files to read first:**
- `lib/flyer/palette-resolver.ts` — `resolveFlyerSurfacePalette()`. Source of truth for derived colors.
- `lib/palette/apply-to-zones.ts` — called by HeroPaletteAutoSync when a hero changes
- `components/editor/HeroPaletteAutoSync.tsx` — runs on flyer open if no palette wrapper exists
- `lib/template-palette.ts` — DEFAULT_RETAIL_PALETTE + normalizeTemplatePalette
- `lib/sample-templates.ts` — where the `clean-today-confidence-every-day` template is defined

**Investigation steps:**

1. In the studio, open the template; in DevTools console run:
   ```js
   const { zones } = window.useEditorStore.getState()
   console.log({
     palette_custom: zones.style_json?.palette_custom,
     style_json: zones.style_json,
     footerBg: zones.footer.backgroundColor,
     footerOverride: zones.footer.footerBackgroundOverride,
     gridBg: zones.productGrid.productAreaBackground,
     gridOverride: zones.productGrid.productAreaBackgroundOverride,
   })
   ```
   Then call `resolveFlyerSurfacePalette(zones)` and check the output.

2. Compare what the resolver returns vs what the canvas renders. If they differ, the rendering layer (FooterZone / ProductGridZone) isn't reading the resolved palette — it's reading the raw zones field instead.

3. Likely culprits:
   - The `palette_custom` in `style_json` may have been written by `applyPaletteToZones` with stale values from a different template (Hero Auto Sync didn't re-extract).
   - The template's `defaultZones.footer.backgroundColor` is a hardcoded orange in `sample-templates.ts` for this template, and `footerBackgroundOverride` is true → resolver trusts it and never re-derives.

4. Memory note (2026-06-29): the user wants footer DEFAULT to pull a *contrasting* secondary from the hero, not a darkened primary. Codex prompt for this work exists at `docs/codex-prompt-footer-default-color.md`. The current bug is narrower than that — the saved palette doesn't even match what the resolver SHOULD return today.

**Required fixes:**

A. **Audit `applyPaletteToZones`** in `lib/palette/apply-to-zones.ts:68-74`. It writes `backgroundColor: palette.footer_bg` AND `footerBackgroundOverride: syncProductAreaBackground ? true : zones.footer.footerBackgroundOverride`. **The override flag bleeds across hero changes**. When the hero is replaced (auto-palette re-runs), the saved override prevents the new hero from re-deriving footer. Fix: when `syncProductAreaBackground` is true, set `footerBackgroundOverride: false` (the hero-derived color is auto, not a manual override).

B. **Resolver fallback chain** in `lib/flyer/palette-resolver.ts:504-511`. When `hasCustomFooterBackground` is true (because the override flag is set from a prior auto-sync), the resolver trusts the stored footer color even if it doesn't match the current hero family. The 2026-06-29 fix added text-color override flags but the bg-override flag is still load-bearing. **Make the bg-override flag also distinguish "manual user pick" from "auto-applied"** — same pattern as `footerTextColorOverride`. Add `footerBackgroundManualOverride?: boolean` set only by the ColorEditor user-picker code path; resolver only trusts it when manual flag is true.

C. **Same for grid**: `productAreaBackgroundOverride` in `productGrid` has the same ambiguity. Add a `productAreaBackgroundManualOverride?: boolean`. Audit all writers (ColorEditor, QuickPaletteBar, apply-to-zones, editor-store) and make sure the flag is only set on EXPLICIT user picks.

D. **For the specific Clean Today template**, after the flag fix, force a re-derivation. The migration is just opening + saving the template — `HeroPaletteAutoSync` will run, write fresh `palette_custom`, and the resolver will return correct colors.

**Acceptance:**
- Open Clean Today template → footer is a hero-derived purple/violet/contrasting color, NOT orange.
- Open any template, manually change footer bg via ColorEditor → it stays as picked (manual override respected).
- Open template, change hero image → footer auto-updates to match new hero (auto override gets overwritten).
- Resolver tests pass: `npx vitest run lib/flyer/palette-resolver.test.ts`.
- Add 2 new test cases:
  1. Saved auto-override should be re-derivable when the hero changes
  2. Manual override should NEVER be re-derived

---

## Bug 5 — Products panel shows "Empty slot" but canvas shows real products

**Symptom (third screenshot from user):** Canvas shows Fresh Tomato, Onion, Potato, etc. — but right-side "PRODUCTS IN THIS FLYER" panel shows PRODUCT 1, 2, 3, 4, 5, 6, 7 all as "Empty slot".

**Cause:** Sync mismatch between `ProductGridZone`'s slot filter and `ProductsEditor`'s slot iteration. The 2026-06-29 fix in `ProductGridZone.tsx:241-251` filters out `removed_from_flyer`/`hidden` products from `slotProductIds`. But `ProductsEditor.tsx` iterates a different slot list (likely raw `productIds`).

**File:** `components/editor/panels/ProductsEditor.tsx` — find the slot iteration loop.

**Fix:** Mirror the same filter logic. Extract `visibleSlotProductIds` into a shared helper in `lib/flyer/grid-slots.ts`:
```ts
export function visibleSlotProductIds(
  productIds: string[],
  productStatesByProductId: Map<string, ProductState>,
  fallback: () => string[]
): string[] {
  const base = productIds.length ? productIds : fallback()
  return base.filter((id) => {
    const state = productStatesByProductId.get(id)
    return !(state?.removed_from_flyer || state?.hidden)
  })
}
```

Use this helper in both `ProductGridZone.tsx` and `ProductsEditor.tsx`.

**Acceptance:**
- Open any flyer with removed products → both canvas and side panel show the SAME number of visible products in the SAME order.
- Add a unit test for `visibleSlotProductIds` covering: all-present, some-removed, all-removed, fallback-when-empty.

---

## Performance improvements (apply after bugs are fixed)

These are not bug fixes but should ship together. From the 2026-06-29 audit:

1. **Per-route caching** on `/api/account/status` (60s window) — already partially done client-side; add server-side `Cache-Control: private, max-age=30`.
2. **Bundle-analyze** and code-split: `EditProductModal`, `ProductLookupDialog`, `ChooseFromBasketsButton`'s modal content all with `dynamic(... { ssr: false })`.
3. **Compress Supabase storage cleanup**: there are 6,838 unused `image_bank` rows (per Supabase MCP audit). Add a one-off script `scripts/prune-orphaned-image-bank.ts` that lists, then deletes, image_bank rows NOT referenced by any `basket_items.image_bank_id`. **Run with `--dry-run` first** and require human confirmation.
4. **Image-bank originals → WebP**: the 7.5 GB image-bank bucket has zero thumbnails and 178 files >5 MB. Write `scripts/compress-image-bank.ts` (uses `sharp`) that for each row generates a 400×400 WebP@q72 thumb stored in `image-bank/thumbs/<id>.webp`, then updates the row's `thumb_url`. Saves ~6 GB of bucket usage.

---

## Constraints

- **Never** bump `next` from 14.2.35 or `eslint-config-next` from 14.2.35.
- **Never** add `motion`, `framer-motion`, `locomotive-scroll`, `lenis`, `node-vibrant`.
- **Never** force-push to main without explicit user OK.
- **Always** run `npx tsc --noEmit` before committing.
- **Always** run `npx vitest run` and confirm pass count didn't decrease (baseline is 1025/1027).
- **Always** append a dated section to `shelfsnap/PROGRESS.md` (newest-first).

## Verification commands (run before committing)

```bash
cd shelfsnap
npx tsc --noEmit                                                                    # must be clean
npx vitest run --testTimeout=20000                                                  # baseline 1025/1027
npx vitest run app/\(app\)/baskets/\[id\]/page.test.tsx                             # if test exists
npx vitest run components/editor/product/EditProductModal.test.tsx                  # bg-remover button
npx vitest run components/inventory/ProductRow.test.tsx                             # inventory bg-remover
npx vitest run lib/flyer/palette-resolver.test.ts components/editor/canvas/FooterZone.test.tsx  # palette
npx vitest run components/editor/panels/ProductsEditor.test.tsx components/editor/canvas/ProductGridZone.test.tsx  # sync
```

Then visually:
- Cold-load `localhost:3000/templates` → click "Clean Today" → footer is purple-family, NOT orange
- Click any product card → "Remove background" button visible in modal regardless of upload state
- Navigate to `/baskets/<any-uuid>` → no runtime error, basket loads
- Open a flyer with 6 products in a 15-product template → both canvas AND side panel show 6 (not 15)

## Commit message

```
Fix: Next 15 basket page params, bg-remover gate, palette override flags, slot-list sync

- Revert Next 15 `use(params)` in baskets/[id]/page.tsx — we're on 14.2.35
- Drop the `custom_image_url` gate on EditProductModal's Remove background button
- Add footerBackgroundManualOverride + productAreaBackgroundManualOverride flags
  so auto-applied palette colors get re-derived on hero changes; manual user picks
  stay sticky
- Extract visibleSlotProductIds() helper and use in both ProductGridZone and
  ProductsEditor so the right panel matches the canvas
- Defer non-critical work in FlyerEditorShell to requestIdleCallback for faster
  studio open

Verified: tsc clean, X/1027 tests pass.
```
