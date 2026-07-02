# Progress

Last updated: 2026-07-02

## Session checkpoint - new Claude session starting - 2026-07-02

What Was Done:
- User is starting a new Claude session; this is a handoff checkpoint of repo state at the switch.
- Confirmed `origin/main` and local branch `safe/editor-polish-plus-bg-removal` are in sync at
  commit `298d45c` ("Remove-bg: surface real errors, first-run model note, immutable /imgly
  caching"). Fixed a missing `remote.origin.fetch` refspec earlier today that had been hiding
  new commits pushed straight to main (see git-workflow notes) - `git fetch` now tracks all
  remote branches correctly.
- A separate parallel session/terminal on this machine has uncommitted, in-progress work not
  yet reviewed or committed:
  - `supabase/migrations/20260702114114_admin_control.sql` - new `admin_control` table mirroring
    billing controls from `stores`, with sync triggers back to `stores`. **Not yet applied to
    production Supabase** (local CLI isn't linked to the live project ref).
  - `lib/admin-control-migration.test.ts` - guard test for the above (passing locally).
  - `docs/PROGRESS.md` local edits (the admin_control entry further down this file).
  - 4 new template thumbnail pairs under `public/templates/thumbs/` (`.webp` + `.blur.txt`) and a
    regenerated `lib/generated/template-thumb-map.json`.
- None of the above has been committed or pushed. The next session should review it, decide
  whether to finish/commit it, then re-sync main via `git push origin <branch>:main`
  (fast-forward only, no force push - see git-workflow-gotchas memory).

Files Changed:
- `docs/PROGRESS.md` (this note only)

Verified:
- `git fetch` + `git rev-parse HEAD origin/main` confirmed branch and main both at `298d45c`
  before this checkpoint was written.

---

## Mandatory onboarding and legal acceptance gate - 2026-07-01

What Was Done:
- Added a hard first-login onboarding gate for protected app pages. Authenticated users now redirect to `/onboarding` until store name, Indian mobile number, India state/location, Terms acceptance, and Privacy Policy acceptance are saved.
- Added a branded three-step onboarding wizard with store details, searchable A-Z India state selection, separate Terms/Privacy links, and a completion state.
- Added authenticated `/api/onboarding/complete` persistence with server-side validation, legal acceptance timestamps, policy versions, and store profile sync fields.
- Added public `/legal/terms` and `/legal/privacy` pages using the supplied policy structure with Flyer Studiyo and ALPHENTA AI SOLUTIONS LLP details.
- Added a Supabase migration for onboarding/legal columns on `stores`, and routed login/signup/OAuth success through onboarding.

Files Changed:
- `lib/onboarding.ts`
- `lib/onboarding.test.ts`
- `app/(app)/layout.tsx`
- `app/(app)/layout.test.tsx`
- `app/onboarding/page.tsx`
- `components/onboarding/StoreOnboardingWizard.tsx`
- `app/api/onboarding/complete/route.ts`
- `app/api/onboarding/complete/route.test.ts`
- `app/legal/terms/page.tsx`
- `app/legal/privacy/page.tsx`
- `components/auth/LoginForm.tsx`
- `components/auth/SignupForm.tsx`
- `components/auth/AuthForms.test.tsx`
- `app/auth/callback/route.ts`
- `lib/store-profile.ts`
- `supabase/migrations/20260701090000_store_onboarding_gate.sql`
- `docs/PROGRESS.md`

Verified:
- Red: `npx vitest run 'lib/onboarding.test.ts' 'app/(app)/layout.test.tsx' 'app/api/onboarding/complete/route.test.ts' --reporter=dot` failed before implementation on the missing helper, missing endpoint, and missing protected-route redirect.
- Green: `npx vitest run 'lib/onboarding.test.ts' 'app/(app)/layout.test.tsx' 'app/api/onboarding/complete/route.test.ts' 'components/auth/AuthForms.test.tsx' --reporter=dot` passed, 4 files / 12 tests.
- Green: `npx vitest run 'lib/store-profile.test.ts' 'components/auth/AuthForms.test.tsx' 'lib/onboarding.test.ts' 'app/(app)/layout.test.tsx' 'app/api/onboarding/complete/route.test.ts' --reporter=dot` passed, 5 files / 17 tests.
- `npx tsc --noEmit --pretty false` passed.
- `npm run dev -- -p 3020` with `NEXT_PUBLIC_DEV_PREVIEW=1` started cleanly.
- Browser QA passed on `http://localhost:3020/onboarding`, `/legal/terms`, and `/legal/privacy`: step 1 rendered, state search selected Maharashtra, legal links opened separate pages, the checkbox enabled acceptance, and the final `Setup Completed!` state appeared.

## Product badge placement and visible grid outlines - 2026-07-01

What Was Done:
- Kept Modern Chevron price tags inside the product card instead of nudging them past the top-left edge.
- Moved default stacked price/MRP blocks up near the top-left card edge to remove the large top gap.
- Changed Buy 1 Get 1 badges to a single horizontal pill so the words do not stack vertically in narrow cards.
- Rendered product card outlines with the active grid border color so hero-derived/new palette grids keep a visible colored outline.
- Aligned the product-grid watermark test with the current `FLYER STUDIYO` spelling used by the component.

Files Changed:
- `components/editor/canvas/ProductCard.tsx`
- `components/editor/canvas/ProductCard.test.tsx`
- `components/editor/canvas/ProductGridZone.tsx`
- `components/editor/canvas/ProductGridZone.test.tsx`
- `docs/PROGRESS.md`

Verified:
- Red: `npx vitest run components/editor/canvas/ProductCard.test.tsx components/editor/canvas/ProductGridZone.test.tsx` failed before the fix on chevron overflow, default price offset, BOGO badge orientation, and card border color.
- Green: `npx vitest run components/editor/canvas/ProductCard.test.tsx` passed, 1 file / 22 tests.
- Green: `npx vitest run components/editor/canvas/ProductGridZone.test.tsx` passed, 1 file / 40 tests.
- `npx tsc --noEmit --pretty false` passed.
- `npm run dev -- --hostname 127.0.0.1 --port 3120` started cleanly; browser smoke check opened `http://127.0.0.1:3120/` with title `Flyer Studiyo` and no console errors. The editor route was not manually inspected because the fresh browser tab was not signed in.

## Magazine Zigzag 13-product readability - 2026-07-01

What Was Done:
- Added regression coverage for the 13-product Magazine Zigzag layout so the lower-left strip cannot collapse into too many tiny product cards.
- Adjusted only the Magazine Zigzag adaptive column selection for high product counts, matching the wider late-count shape before the 15-product hand-tuned layout.
- Left every other quick layout implementation unchanged.

Files Changed:
- `lib/grid-layouts.ts`
- `lib/grid-layouts.test.ts`
- `docs/PROGRESS.md`

Verified:
- Red: `npx vitest run lib/grid-layouts.test.ts` failed before the fix because the 13-product Magazine Zigzag lower-left area contained 7 cells.
- Green: `npx vitest run lib/grid-layouts.test.ts` passed, 1 file / 14 tests.
- Green: `npx vitest run components/editor/panels/GridEditor.test.tsx` passed, 1 file / 14 tests and 1 skipped.
- `npx tsc --noEmit --pretty false` passed.

## Vercel Hobby cron compatibility - 2026-06-29

What Was Done:
- Changed the Vercel rate-limit cleanup cron from hourly to daily so production deploys work on the current Hobby Vercel account.
- Kept the cleanup endpoint and Supabase RPC unchanged.
- Removed the duplicate app-route-group root page at `app/(app)/page.tsx`; it conflicted with the public `app/page.tsx` because route groups do not add URL segments, which broke Next's app manifest generation during production builds.

Files Changed:
- `app/(app)/page.tsx`
- `app/demo-blockers.test.ts`
- `vercel.json`
- `docs/PROGRESS.md`

Verified:
- Red: `npx vercel deploy --prod --yes` failed before the change because Hobby accounts allow only daily cron jobs.
- Red: Vercel production build then failed on a missing `.next/server/app/(app)/page_client-reference-manifest.js` generated from the duplicate root page conflict.
- Green: `npx vitest run app/demo-blockers.test.ts --testTimeout=15000` passed, 1 file / 6 tests.
- Green: `npx vercel deploy --prod --yes` completed production deploy `dpl_A7DfgUm9YA3hyfGyewYCGWB13yN9`, aliased to `https://shelfsnap-vercel-client-demo.vercel.app`.
- `npx vercel inspect https://shelfsnap-vercel-client-demo-2oty9qpw3.vercel.app` reported production status `Ready`.
- Live health check `https://shelfsnap-vercel-client-demo.vercel.app/api/health` returned HTTP 200 with app version `baf94e79f656`; it also reported `supabase.admin_client_not_configured`, so Vercel still needs the Supabase admin env vars for admin-only health/cron paths.
- `npx vercel logs https://shelfsnap-vercel-client-demo-2oty9qpw3.vercel.app --level error --since 1h` found no runtime error logs.
- `git diff --check -- app/demo-blockers.test.ts vercel.json docs/PROGRESS.md components/editor/canvas/ProductCard.tsx components/editor/canvas/ProductCard.test.tsx components/editor/product/EditProductModal.tsx components/editor/product/EditProductModal.image-flow.test.tsx components/editor/canvas/ProductGridZone.test.tsx` passed with only LF/CRLF warnings.
- Local `npm run build` timed out on Windows after the source fix, but the Vercel production Linux build completed successfully in about 2 minutes.

## SAVE badge green default restore - 2026-06-29

What Was Done:
- Restored the default `SAVE` offer badge color to green (`#15803D`) so it matches the meaning of saving money.
- Kept `% OFF` and `Buy 1 Get 1` badges purple by default when the badge color is still untouched.
- Preserved explicit non-default badge colors so user-selected colors still win.

Files Changed:
- `components/editor/canvas/ProductCard.tsx`
- `components/editor/canvas/ProductCard.test.tsx`
- `docs/PROGRESS.md`

Verified:
- Red: `npx vitest run components/editor/canvas/ProductCard.test.tsx --testTimeout=15000` failed before the patch because `SAVE` still rendered purple.
- Green: `npx vitest run components/editor/canvas/ProductCard.test.tsx --testTimeout=15000` passed, 1 file / 22 tests.
- Focused canvas suite: `npx vitest run components/editor/canvas/ProductCard.test.tsx components/editor/canvas/ProductGridZone.test.tsx --testTimeout=15000` passed, 2 files / 61 tests.
- `npx tsc --noEmit --pretty false` passed.
- `git diff --check -- components/editor/canvas/ProductCard.tsx components/editor/canvas/ProductCard.test.tsx docs/PROGRESS.md` passed with only LF/CRLF warnings.

## Product modal image flow cleanup and position fix - 2026-06-29

What Was Done:
- Removed the duplicate `Upload` action from the Edit Product modal so `Change Image` is the single image-only replacement path.
- Kept `Replace Product` unchanged for replacing the full product details from another inventory/product lookup result.
- Replaced the closed `Advanced - Image position` disclosure with an always-open `Edit Image Position` section.
- Changed product image panning from `object-position` to `translate(x, y) scale(...)` so vertical image offsets visibly move the image in cards, preview, and export rendering.

Files Changed:
- `components/editor/product/EditProductModal.tsx`
- `components/editor/product/EditProductModal.image-flow.test.tsx`
- `components/editor/canvas/ProductCard.tsx`
- `components/editor/canvas/ProductCard.test.tsx`
- `components/editor/canvas/ProductGridZone.test.tsx`
- `docs/PROGRESS.md`

Verified:
- Red: `npx vitest run components/editor/product/EditProductModal.image-flow.test.tsx components/editor/canvas/ProductCard.test.tsx components/editor/canvas/ProductGridZone.test.tsx --testTimeout=15000` failed before the UI/renderer update because `Upload` still rendered and image pan still used the old positioning behavior.
- Green: `npx vitest run components/editor/product/EditProductModal.image-flow.test.tsx components/editor/canvas/ProductCard.test.tsx components/editor/canvas/ProductGridZone.test.tsx --testTimeout=15000` passed, 3 files / 67 tests.

## Product modal image action button colors - 2026-06-29

What Was Done:
- Updated the Edit Product modal action buttons below image scale so `Change Image` uses a yellow outline treatment and `Replace Product` uses a green outline treatment.
- Kept the button layout, icons, labels, and actions unchanged.
- Added focused regression coverage for the two outline classes.

Files Changed:
- `components/editor/product/EditProductModal.tsx`
- `components/editor/product/EditProductModal.image-flow.test.tsx`
- `docs/PROGRESS.md`

Verified:
- Red: `npx vitest run components/editor/product/EditProductModal.image-flow.test.tsx --testTimeout=15000` failed before the class update because `Change Image` still had the default outline class.
- Green: `npx vitest run components/editor/product/EditProductModal.image-flow.test.tsx --testTimeout=15000` passed, 1 file / 6 tests.
- In-app browser opened `http://localhost:3000/studio/snacks-stockup-snack-attack` with title `Flyer Studio` and no console errors, but returned an empty DOM snapshot, so modal visual locator validation was not usable from that browser surface.

## Demo account unlimited route-gate fix - 2026-06-29

What Was Done:
- Fixed missed server account-gate calls so authenticated email is passed into `requireAccountCapability(...)` everywhere the demo account can hit protected API routes.
- This preserves the existing unlimited override for `demo@shelfsnap.app` on baskets, basket items, image library, inventory bulk import, image matching, POS import, and remove.bg.
- Added a source guardrail test so future account capability checks cannot silently omit the email and reintroduce demo-account restrictions.

Files Changed:
- `app/api/baskets/route.ts`
- `app/api/baskets/[id]/route.ts`
- `app/api/baskets/[id]/items/route.ts`
- `app/api/image-bank/library/route.ts`
- `app/api/inventory/bulk-insert/route.ts`
- `app/api/match-images/route.ts`
- `app/api/pos/v1/products/route.ts`
- `app/api/remove-bg/route.ts`
- `app/demo-blockers.test.ts`
- `docs/PROGRESS.md`

Verified:
- Red: `npx vitest run app/demo-blockers.test.ts --testTimeout=15000` failed before the route patch on `app/api/baskets/route.ts`.
- Green: `npx vitest run app/demo-blockers.test.ts --testTimeout=15000` passed, 1 file / 6 tests.
- Focused route suite passed: `npx vitest run app/demo-blockers.test.ts lib/server/account-gate.test.ts app/api/baskets/[id]/route.test.ts app/api/image-bank/library/route.test.ts app/api/inventory/bulk-insert/route.test.ts app/api/pos/v1/products/route.test.ts app/api/remove-bg/route.test.ts --testTimeout=15000`, 7 files / 34 tests.
- `npx tsc --noEmit --pretty false` passed.

## Pre-launch hardening: Sentry, Supabase rate limit, logging, backup drill - 2026-06-28

- Added `@sentry/nextjs@8.55.2` manually for Next 14.2.35 using `sentry.client.config.ts`, `sentry.server.config.ts`, `sentry.edge.config.ts`, and the existing `instrumentation.ts`. Enabled only in production when `NEXT_PUBLIC_SENTRY_DSN` is set; traces sample at 10%, replay remains 0%.
- Replaced the shared request guard's in-memory-only limiter with Supabase RPC `rate_limit_check()` backed by migration `20260628013000_rate_limit_events.sql`. RPC failures/timeouts fall back to the existing in-memory limiter and report to Sentry in production.
- Added Vercel Cron route `/api/cron/cleanup-rate-limits` plus `vercel.json` hourly schedule to delete rate-limit rows older than 24 hours. Requires `CRON_SECRET` in production.
- Removed active Redis cache/invalidation imports from production API routes so `lib/server/redis-cache.ts`, `cache-keys.ts`, and `cache-invalidation.ts` remain dormant for August.
- Added `lib/server/logger.ts` JSON-line logging and wrapped all `app/api` routes with `withLogging`.
- Added `/api/health`, public `/status`, and `MAINTENANCE_BANNER` support across the authenticated app layout.
- Added `scripts/backup-supabase.sh`, `scripts/README.md`, `docs/RESTORE.md`, `scripts/loadtest.k6.js`, and ignored `backups/`.

Verification:
- `npx tsc --noEmit --pretty false` passed in about 7s.
- Focused route/guard suite passed: 13 files / 63 tests in about 29.5s.
- Full Vitest suite passed in 4 shards, single worker: shard 1 103.5s (36 files / 265 tests), shard 2 101.0s (36 / 280), shard 3 102.4s (35 / 243), shard 4 101.3s (35 / 195). Total: 142 files / 983 tests.
- `npm run build` skipped because port 3000 had an existing `node` listener, per launch-hardening guardrail.
- Connection-hygiene timing fixture for independent rate-limit/body-prep waits: sequential average 95.1ms, parallel average 47.5ms on this Windows run.

## Offer badges: Buy 1 Get 1 type, purple default, per-product chip selector - 2026-06-25

Branch: `safe/editor-polish-plus-bg-removal`. Offer-badge system overhaul (3 tasks).

- **Task 1 — "Buy 1 Get 1" badge type** replaces the free-text *Custom* option in every badge picker (Grid panel, Products panel, Edit Product modal). New `"bogo"` `OfferBadgeType`; `getOfferBadgeLabel`/`getOfferBadgeText` return the fixed "BUY 1 GET 1 FREE", `isInvalidDiscountPricing` treats it as always-valid (no MRP needed). `custom` kept internally for back-compat rendering. Renders as a bold purple **pill** (`data-offer-badge="bogo"`, FlyerWorks style) in the card's top-right, clipped within the card.
- **Task 2 — bolder, purple-by-default badges.** SAVE / % OFF circular badge enlarged (32→36px, fonts up) and now defaults to **purple** (`#4B1D83`) unless the user picked a custom colour (green `SAVE_BADGE_DEFAULT` kept only as the "untouched" sentinel). BOGO uses the same resolved colour.
- **Task 3 — per-product offer-badge chips.** Removed the per-product "Use global price style" toggle (+ nested show price/MRP/badge toggles + custom-text). Replaced with a compact, mutually-exclusive chip row: **Flyer default · SAVE · % OFF · Buy 1 Get 1 · No badge** (`product-badge-chip-<id>-<choice>`). Picking a specific badge overrides just that product (`use_global_pricing=false`); "Flyer default" reverts. When Buy 1 Get 1 is active the card auto-hides MRP/discount (standard practice). Per-product price/MRP visibility still lives in the Edit Product modal.
- Files: `lib/types.ts`, `lib/discount.ts` (+ test), `components/editor/canvas/ProductCard.tsx` (+ test), `components/editor/panels/GridEditor.tsx`, `components/editor/panels/ProductsEditor.tsx` (+ test), `components/editor/product/EditProductModal.tsx`.

Verified: tsc clean; full suite 931 passed; build success.

## Modern chevron price badge: bigger + flush to corner - 2026-06-25

`ProductCard` only. The modern-chevron price badge read a touch small vs. reference flyers and had a thin gap above it. Scaled the chevron up 1.15x and added a 2px top-left translate so it sits tight in the corner (no top gap). Scoped to `modern_chevron` only (transform on the inner price-strip; the `price-block` container stays at top:0/left:0 so positioning logic/tests are unchanged). +test. tsc clean; build success; ProductCard tests 15/15.

## Fix: templates open fresh, not a previous editing session - 2026-06-25

`FlyerEditorShell` only. Bug: opening a template re-opened a previous session's edits (e.g. after a laptop restart). Cause: clicking a template normally creates a real flyer (UUID) via `/api/flyers/create`, but when that call fails (offline/dev) it falls back to `/studio/<template-slug>`, and `normalizeZones` then loaded the persisted localStorage draft stored under that slug. Fix: only resume a persisted draft for real saved flyers (UUIDs, which live in "My Flyers"); templates / demo (non-UUID ids) always open fresh from the template. Extracted `shouldOpenTemplateFresh(flyerId, forceRefresh)` and used it in `hydrate`. +tests (shouldOpenTemplateFresh logic; normalizeZones ignores a stale slug draft on fresh open but still resumes it on the non-fresh path). tsc clean; full suite 925 passed; build success.

## Quick palette bar: grid-edit toggle + collapsible colour section - 2026-06-25

`QuickPaletteBar` only. Added a **Grid editing on/off** toggle at the top of the floating bar (drives the store's `isGridEditing`, highlights blue when active) so users can move/resize products without opening the Grid panel. Made the **COLOR** section collapsible — clicking the COLOR label opens/closes the grid+footer swatches (the grid-edit toggle stays available when collapsed). +tests. tsc clean; build success; QuickPaletteBar tests 6/6.

## Quick palette toolbar polish: position, live preview, reset - 2026-06-25

`QuickPaletteBar` only. Nudged left toward the grid (`right-2` → `right-8`); colour now updates live while dragging the picker (`onInput` → `updateZonesPreview`, `onChange` → `updateZones`) so it feels smooth with no autosave/undo churn; added a **reset** button that clears the manual grid override and re-derives grid + footer from the auto/template palette. +test. tsc clean; build success; QuickPaletteBar tests 4/4.

## Palette pipeline P2+P3: footer-style chooser + quick colour toolbar - 2026-06-25

Branch: `safe/editor-grid-background-resolution-polish`. Additive; colour-only application (never touches products/basket/layout).

What was done:

- **P2 — footer source modes + 3-option chooser (Colors module).** `roles.ts` gains `footerSource: "dominant" | "secondary" | "classic"` so the footer can come from the dominant hero colour (default; e.g. blue hero → blue footer), the secondary/support colour (e.g. a gold "dealer" footer), or a safe deep-slate. Threaded through `buildPaletteFromPixels` + the `/palette-from-hero` route. The Colors panel now shows three "Suggested footer styles" cards (Hero color / Secondary / Classic dark); one tap regenerates from the SAME hero and applies via `applyPaletteToZones` (colours only — products/basket untouched).
- **P3 — floating quick Grid/Footer colour toolbar.** New `QuickPaletteBar` mounted in the gap on the right edge of the canvas (between canvas and the right panel). Two icon swatch buttons (Grid, Footer) open a native colour picker for a one-tap manual override when the auto palette is off. Editor-only chrome (`data-export-ignore`, outside the exported flyer node) so it never appears in WhatsApp/Print. Grid writes a manual override (keeps winning across hero changes); footer writes `footer.backgroundColor`.
- Files: `lib/palette/roles.ts` (+ test), `app/api/templates/palette-from-hero/route.ts`, `components/editor/panels/ColorEditor.tsx`, `components/editor/QuickPaletteBar.tsx` (+ test), `components/editor/FlyerEditorShell.tsx`.

Verified: tsc clean; full suite 919 passed; build success.

## Palette pipeline P1: grid blends with the hero bottom - 2026-06-25

Branch: `safe/editor-grid-background-resolution-polish`. Palette engine change (authorized: the prior "don't touch palette" rule is lifted for this work). Backward compatible.

Analysis recorded: the editor's "AI palette" is the DETERMINISTIC pixel engine (`extract.ts` + `roles.ts`), not Gemini (Gemini review is opt-in and unused in the editor). Flow: `readHeroPixels` (64x64) → `/palette-from-hero` (`buildPaletteFromPixels`) → wrapper(palette+palette_custom) → `applyPaletteToZones` (colors only — never products/basket) → render via `resolveFlyerSurfacePalette`. Failure modes vs intent: (1) grid was `lightTint(primary)` = near-white, never the hero bottom; (2) footer is always darkened-dominant, no secondary mode; (3) resolver family-guard can override hero hues — but it already trusts a genuine hero palette (custom.primary set), so left as-is.

What was done (P1):

- **Grid now blends into the hero's bottom.** New `extractHeroBottomColor` averages the hero's bottom ~15% band; `buildPaletteFromPixels` samples it and `roles.ts` sets `grid_bg` to a **lightened tint of that hero-bottom colour** (`heroBottomGrid`, luminance floor 0.55 so white cards / price badges stay legible — the "safe blend" you chose). Falls back to the old dominant-hue tint when geometry is unknown, so existing/no-geometry paths are unchanged.
- Files: `lib/palette/extract.ts` (+ test), `lib/palette/roles.ts` (+ test), `lib/palette/index.ts`.

Verified: tsc clean; full suite 131 files / 913 passed; build success.

Next (greenlit): P2 — palette chooser with 3 options incl. footer secondary mode (Colors module, colors-only). P3 — floating quick Grid/Footer color toolbar between canvas and panel.

## Offer badge BOGO/Combo quick presets - 2026-06-25

Branch: `safe/editor-grid-background-resolution-polish`. Additive UI only — no new badge type, no rendering/logic change.

What was done:

- **BOGO / Combo / Free Gift quick presets** on the custom offer badge. When the offer badge type is "Custom", a row of one-tap chips (BUY 1 GET 1, BUY 2 GET 1, COMBO OFFER, FREE GIFT) fills `custom_offer_text` — both for the flyer-wide badge and per-product. Reuses the existing `custom` badge path (`OFFER_TEXT_PRESETS` constant); nothing else changes.
- Decision: did NOT add new grid-layout IDs for "few products" — the existing few-product layouts (Center Stage, Twin Peaks, Hero Top-Left, Footer Feature) plus the now count-aware Mosaic/Hero Mixed already cover 3/5/7-product flyers, and new layout IDs would touch the core layout generator (avoided per the "don't break anything" constraint).
- Files: `components/editor/panels/ProductsEditor.tsx` (+ test).

Verified: tsc clean; full suite 130 files / 891 passed; build success.

## Grid: partial-row Add slots + count-aware mosaic/hero-mixed - 2026-06-25

Branch: `safe/editor-grid-background-resolution-polish`. Additive grid behavior; the working 15-product paths and canonical presets are untouched.

What was done:

- **A — Uniform partial-row Add-product slots.** A partial last row (e.g. 15 products in a 4-column grid → one spare cell) now fills the trailing cells with "Add product" slots instead of leaving a dead blank, so the user can keep adding. Editor-only (`AddProductSlot` is `selection-chrome`, hidden on export; grid cell geometry is template-fixed so export is unaffected). `ProductGridZone` uniform branch only.
- **B — Count-aware Mosaic / Hero Mixed.** `getMixedPreset(type, count)` now generates a clean, gap-free tiling for the actual product count (e.g. a real 5-product mosaic: one 2x2 feature + four cards) instead of a fixed 9/10-slot preset that hid extra products. The hand-tuned canonical presets are preserved exactly at their design counts (mosaic 10, hero 9); a safety cap (`MIXED_PRESET_MAX = 16`) prevents runaway grids; rare counts that can't host a feature fall back to a plain tiling, and any uncovered mixed cell becomes an Add-product slot. `renderMixedGrid` renders those add-slots (editor-only). GridEditor "hidden products" hint is now count-aware ("arranges N products"); no more "5 hidden" for a 5-product mosaic.
- Files: `lib/grid-presets.ts` (+ new test), `components/editor/canvas/ProductGridZone.tsx` (+ tests), `components/editor/panels/GridEditor.tsx`.

Verified: tsc clean; full suite 129 files / 886 passed; `npm run build` success (a transient build-worker crash when run concurrently with the test suite was confirmed spurious — standalone build is green).

Still pending (greenlit, next): C — additive few-product / BOGO-Combo offer presets.

## Editor UI polish round 2: pad layout, de-dupe price position, thinner quick-layout line - 2026-06-25

Branch: `safe/editor-grid-background-resolution-polish`. UI/CSS-only; no logic/layout-engine/data changes.

What was done:

- **Position pads no longer clip + helper text moved beside the square.** Removed `overflow-hidden` (the dot was being cut at the edges) and laid out each control as a row: the compact card pad on the left, a concise one-line helper (+ "Reset position" for the product pad) beside it on the right — frees vertical space and stops the cramped/cropped look. Copy shortened ("Move the product image inside the card." / "Moves sale price + MRP together. Offer badge stays fixed."). `ProductPositionControl`, `PricePositionControl`.
- **Price position removed from the Grid panel.** It was duplicated in both Grid and Products; the Grid panel is layout-only, so price position now lives only in Products → Price Tag Settings (`GridEditor` no longer renders/imports `PricePositionControl`; replaced the stray note line). Updated `GridEditor.test`.
- **Quick Layouts feature outline is thinner/smoother** — feature/hero cell red border is now 1px `border-[#ED1648]/80` (was `border-2`), regular cells softened to `border-amber-300/60`.
- Files: `components/editor/controls/ProductPositionControl.tsx`, `components/editor/controls/PricePositionControl.tsx` (+ tests), `components/editor/grid/QuickLayoutTile.tsx`, `components/editor/panels/GridEditor.tsx` (+ test), `components/editor/panels/ProductsEditor.test.tsx`.

Verified: tsc clean; full suite 129 files / 882 passed; build success.

## Editor UI polish: compact card position pads + Quick Layouts restyle - 2026-06-25

Branch: `safe/editor-grid-background-resolution-polish`. UI/CSS-only; no logic, layout-engine, data, or saved-state changes. Next 14.2.35 unchanged.

What was done:

- **Position pads are now compact product-card replicas** instead of wide full-width rectangles. Both `ProductPositionControl` and `PricePositionControl` use the same small square card (`h-24 w-24`, white card + image-area + name-strip silhouette) so the drag target reads as a real card and takes far less space. All drag/keyboard/aria/testid behavior unchanged (pure visual).
- **Price position accent is yellow** (`#F59E0B`) for the dashed guide, dot, price-chip silhouette and label icon — clearer contrast vs the product pad's blue (`#00AEEF`), so the two are not confused.
- **Quick Layouts restyle** (`QuickLayoutTile` / `QuickGridLayouts`): replaced the heavy/ugly blue previews with a **light-yellow grid** (`#FEFCE8`), white product cells (amber borders), and a **red outline on the feature/hero card** so the highlighted product is instantly identifiable. Section blue accents (bg/icon/description) neutralized to amber/muted. Selected-tile red ring kept.
- Files: `components/editor/controls/ProductPositionControl.tsx`, `components/editor/controls/PricePositionControl.tsx` (+ test), `components/editor/grid/QuickLayoutTile.tsx`, `components/editor/grid/QuickGridLayouts.tsx`.

Verified: `tsc --noEmit` clean; full `npm run test -- --pool=forks --maxWorkers=1` → 129 files, 882/882 passed; `npm run build` → success.

Deliberately NOT changed (logged for the next focused pass, to avoid breaking the grid engine / saved flyers): uniform-4x3 trailing "Add product" slot; mosaic / hero-mixed support for arbitrary (e.g. 5) product counts; hero logo position + headline-overlay are saved-state / remote-template values (code defaults are already top-left + overlay-off for designed_image).

## Auto-sync flyer product edits into store Inventory (categorized) - 2026-06-25

Branch: `safe/editor-grid-background-resolution-polish`. UI + pure-logic only; localStorage inventory (no new deps/DB/migrations/auth/billing). Next 14.2.35 unchanged.

What was done:

- **Flyer edits now feed the Inventory module automatically.** When a shopkeeper sets a sale price / MRP / name / unit / image on a flyer product, those values are remembered on their store inventory so the next flyer auto-fills them (the read side, `lookupPriceFromInventory`, already powers basket autofill). Built on the existing deterministic price-memory infra (`rememberPriceToInventory` → localStorage `inventory-store`), no AI, quota-safe and best-effort (never throws / never blocks editing).
- **Right architecture / single bridge.** New `lib/inventory-sync.ts`: `resolveFlyerInventoryInput(product, state)` (pure — merges base product + per-product override so the flyer's edited values win, resolves the user image over the catalog image, attaches a category) and `syncFlyerProductToInventory(product, state)` (best-effort write through `rememberPriceToInventory`). A new inventory row is created only when a valid sale price exists; otherwise an existing row is matched (image_bank_id → barcode → sku → normalized name) and its price/MRP/unit/image/category backfilled.
- **Categorized inventory.** New `lib/inventory-category.ts` `inferProductCategory(name)` — deterministic, ordered keyword map into everyday aisles (biscuits, chocolate, noodles, beverages, laundry, cleaning, personal care, dairy, oil, masala, staples, snacks, fruits, vegetables); specific buckets before generic (Oreo→biscuits not chocolate; Cadbury "Dairy Milk"→chocolate; plain milk→dairy). Used only when the product has no category of its own. `rememberInventoryPrice` now also backfills `category` on an existing uncategorized row.
- **Wired at commit points** (not per keystroke): `EditProductModal.saveAndClose`, `ProductsEditor` inline name/sale/MRP/unit field `onBlur`, and `ImageEditor.uploadSelectedProduct` (product image override).
- New files: `lib/inventory-sync.ts` (+ test), `lib/inventory-category.ts` (+ test). Edited: `lib/inventory-price-memory.ts` (category backfill), `components/editor/product/EditProductModal.tsx`, `components/editor/panels/ProductsEditor.tsx`, `components/editor/panels/ImageEditor.tsx` (+ ProductsEditor test).

Verified: `tsc --noEmit` clean; full `npm run test -- --pool=forks --maxWorkers=1` → 129 files, 882/882 passed; `npm run build` → success.

## Editor polish: hero/logo panel order, logo preview, grid-bg override, 85% scale, basket icon - 2026-06-25

Branch: `safe/editor-grid-background-resolution-polish`. UI + pure-logic only; no deps/DB/auth/billing/migrations/cache. Next 14.2.35 unchanged. Footer palette pipeline untouched.

What was done:

- Images panel reordered so the **Hero image** card renders before the **Store logo** card (`ImageEditor`), each with a plain-language heading + helper line for non-technical shop owners. `data-testid="hero-image-section"` / `data-testid="store-logo-section"` anchor the order; hero file input label is now "Replace hero image".
- Hero image card now shows a compact **current hero image preview** thumbnail (`hero-image-preview`, 80px tall, max 220px wide, `object-contain`) with a "No hero image yet" empty state (`hero-image-preview-empty`), sourced from `zones.hero.backgroundImage` (same URL the canvas uses). The native "Choose File" input is replaced by a styled neutral button with a green `FolderOpen` icon (`hero-replace-icon`, `text-emerald-600`) — basket-icon pattern; the hidden input keeps `aria-label="Replace hero image"` so existing flows/tests keep working.
- Store logo card gains a 64px live preview (`LogoBadge`), a clear "No logo uploaded" empty state (`logo-empty-state`), and a plain-English active-state line (`logo-active-state`: "Showing on hero/footer" / "Logo is hidden…" / "Upload a logo…"). Editor-only chrome — no canvas/export change.
- `applyPaletteToZones` preserves a manual Product Area background override across hero swaps / palette regenerations (only repaints `productAreaBackground` when `productAreaBackgroundOverride !== true`). Manual override keeps winning; no-override case still gets the hero-derived grid background via the resolver. Footer/card logic untouched.
- **Default product image scale → 125%, unified behind one constant.** Iterated on the default (1.15 felt large in 5x3 → 0.85 hid images behind badges in dense layouts → 1.0 → settled on **1.25**, which fills cards well across layouts). New `DEFAULT_PRODUCT_IMAGE_SCALE = 1.25` in `lib/product-controls.ts` is now the single source of truth: `createDefaultZones` seeds it, and every read-path falls back to it so the grid render, the Edit Product preview, and both scale sliders always agree (previously the grid fell back to 1.15, sliders to 1, and the modal to nothing — a product could render at a different size than its editor showed). Existing saved flyers keep their persisted value; per-product `image_scale` overrides still multiply on top. Files: `lib/product-controls.ts`, `lib/sample-templates.ts`, `components/editor/canvas/ProductGridZone.tsx`, `components/editor/product/EditProductModal.tsx`, `components/editor/panels/GridEditor.tsx`, `components/editor/panels/ProductsEditor.tsx`.
- Only the basket icon in "Choose from Baskets" is tinted green (`text-emerald-600`); the button stays the neutral outline variant.
- **Editing-product highlight.** In "Products in this flyer" (`ProductsEditor`), the row currently being edited (expanded) gets a green outline (`border-emerald-500 ring-2 ring-emerald-500/60`) + `data-editing` so a user can tell at a glance which product they're editing; all other rows stay neutral. `data-testid="product-editor-row-<slot>"` anchors it. Reinforced the single emerald "editing" accent: the active "Product N" number + chevron + "Editing Product N" header all turn emerald-600 (deliberately not red — red is reserved for primary/destructive actions and red+green clashes). Previous/Next styled as a navigation pair — Previous neutral (outline), Next emerald-filled (forward/continue).
- **Position-pad icons.** The two mover-dot pads now carry a label icon matching their dot colour so they're not confused: a blue `ImageIcon` (`#00AEEF`) on "Product image position" (`ProductPositionControl`) and a red `Tag` icon (`#ED1648`) on "Price position" (`PricePositionControl`). Testids `product-position-icon` / `price-position-icon`.

Files changed: `components/editor/panels/ImageEditor.tsx`, `components/editor/panels/ChooseFromBasketsButton.tsx`, `lib/palette/apply-to-zones.ts`, `lib/sample-templates.ts`, plus tests (`ImageEditor.test.tsx`, `ChooseFromBasketsButton.test.tsx`, `apply-to-zones.test.ts`, `sample-templates.test.ts`).

Verified: `npm ls next eslint-config-next` → 14.2.35 (unchanged); `tsc --noEmit` clean; full `npm run test -- --pool=forks --maxWorkers=1` → 127 files, 860/860 passed; `npm run build` → success.

## Cache Control Phase 1 - safety-first no-store headers - 2026-06-24

What was done:

- Added a single cache-control helper module `lib/server/cache-control.ts`: `NO_STORE_HEADERS` (frozen: `Cache-Control: no-store, no-cache, must-revalidate, proxy-revalidate` + `Pragma: no-cache` + `Expires: 0`), `noStoreHeaders()`, `applyNoStore(res)`, `privateNoStoreJson(data, init?)`, and `withNoStore(handler)` (wraps an App Router handler so every return path - success/4xx/5xx/redirect - is no-store, preserving param/context types).
- Defined `publicShortCacheHeaders()` for a future phase only; it is not wired to any route. Phase 1 deliberately adds no public/aggressive caching.
- Applied `no-store` via `withNoStore` to API routes and the auth callback by renaming each exported handler to a private function and re-exporting through the wrapper, leaving internal route logic unchanged.
- `image-bank/search` and `image-bank/facets` were inspected as public-cache candidates and rejected for Phase 1 because upload/user-contributed rows can be involved; they receive `no-store` now and are left for a later public-cache review.
- No schema, migrations, package/framework, auth, billing, or credits logic changes; headers only.
- Resolved cache-control branch rebase after PR #17; preserved latest editor/palette work and no-store route headers.

Files changed:

- New: `lib/server/cache-control.ts`, `lib/server/cache-control.test.ts`, `tests/cache-control-routes.test.ts`.
- Edited (handler-to-wrapped-export only): `app/auth/callback/route.ts`, `app/api/credits/check/route.ts`, `app/api/credits/use/route.ts`, `app/api/baskets/route.ts`, `app/api/baskets/[id]/route.ts`, `app/api/baskets/[id]/items/route.ts`, `app/api/flyers/create/route.ts`, `app/api/flyers/[id]/render/route.ts`, `app/api/generate-template/route.ts`, `app/api/remove-bg/route.ts`, `app/api/pos/v1/products/route.ts`, `app/api/inventory/bulk-insert/route.ts`, `app/api/match-images/route.ts`, `app/api/templates/palette-from-hero/route.ts`, `app/api/image-bank/library/route.ts`, `app/api/image-bank/search/route.ts`, `app/api/image-bank/facets/route.ts`.

Verified:

- `npm ls next eslint-config-next` -> `next@14.2.35`, `eslint-config-next@14.2.35` (unchanged).
- `npx tsc --noEmit --pretty false` -> exit 0.
- `npm run build` -> exit 0.
- Focused: `npx vitest run lib/server/cache-control.test.ts tests/cache-control-routes.test.ts` -> 24/24 passed.
- Full: `npm run test -- --pool=forks --maxWorkers=1` -> 107 files, 677/677 passed.

## Hero Palette Engine v2 — hero-driven grid/footer palette - 2026-06-24

Branch: `safe/product-position-controls`. Palette extraction/resolution/application only. No deps/DB/auth/billing/cache/migrations. Next 14.2.35. Not committed.

Root cause: fresh templates rendered their palette from `resolveFlyerSurfacePalette` (template *family* classification + curated flat style), which never looks at the actual hero pixels — and `guardSurfacePrimary` actively *replaced* a cool primary (e.g. a purple Flash-Sale hero) with a warm family colour. Hero pixel extraction only ran on an explicit "Generate palette from hero" click or a hero upload, so bundled templates showed family red/teal instead of the hero's purple/pink.

What was done:
- **Engine v2 role selection** (`lib/palette/roles.ts`): surfaces now derive from the *dominant* hero colour. footer_bg = darkened dominant hero colour; grid_border = dominant (contrast-checked, falls back to support→accent); grid_bg = a *very light tint* of the dominant hue (not a saturated fill); footer_accent = brightest accent, contrast-safe; price_badge = hero red if present else `#C61515` only; offer_badge = hero green else `#15803D`; card_bg always `#FFFFFF`. Added `selectPaletteRoles()` returning a full **debug report** (extracted colours, per-role winner + reason). Gemini is NOT involved — extraction is pure, deterministic pixel maths (`lib/palette/extract.ts` + `roles.ts`); the only optional Gemini hook (`palette/gemini-review`) is unchanged and off this path.
- **Decision/resolution layer** (`lib/flyer/palette-extraction.ts`, new): `shouldRegenerateHeroPalette(zones)` (regenerate only for a fresh template hero with flat/family style — never over a saved/curated/user wrapper), `classifyPaletteSource()` → user|template_curated|hero_extracted|family_fallback|safe_fallback, and `describeHeroPalette(pixels)` debug helper.
- **Auto-application** (`components/editor/HeroPaletteAutoSync.tsx`, new; mounted in `FlyerEditorShell`): on a *fresh* template open (no saved draft, not dirty, not a UUID/AI flyer, no palette wrapper) it reads the current hero pixels, runs Engine v2, and applies grid/footer/badges + a `hero-auto` `style_json` wrapper. Strict guards mean it never clobbers a user override or curated palette; CORS-tainted/offline heroes silently keep the family fallback. Hero uploads already regenerate via `ImageEditor`; "Generate palette from hero" already uses the current hero image.
- card_bg untouched by palettes (kept from the prior Colors task); precedence = user → saved flyer → curated template → hero-extracted → family → safe.

Files changed: `lib/palette/roles.ts`; new `lib/flyer/palette-extraction.ts`, `components/editor/HeroPaletteAutoSync.tsx`; `components/editor/FlyerEditorShell.tsx` (mount). New tests: `lib/flyer/palette-extraction.test.ts`; engine cluster tests added to `lib/palette/roles.test.ts`.

Verified: `tsc --noEmit` clean; `next lint --max-warnings=0` clean; `npm run build` exit 0 (dev server stopped for build, `.next` cleared, dev restarted on :3000, /login 200); full suite `--pool=forks --maxWorkers=1` → 117 files / 774 tests passed.

## Color system: ownership, white card default, palette precedence, templates scroll - 2026-06-24

Branch: `safe/product-position-controls`. UI + pure-logic only. No deps/DB/auth/billing/cache/Supabase migrations. Next 14.2.35 unchanged. Not committed.

What was done:
- **Color control ownership (Grid → Colors):** removed all color editing from `GridEditor` (Sale price / MRP / Offer badge color fields + the whole "Card Background (All)" block, the `SmoothCardBackgroundField` component, hex helpers, and now-unused imports). Grid is layout-only; Price Position untouched; badge size sliders stay, badge colors moved.
- **Colors module reorganized** into 5 sections: Auto Palette (non-overlapping wrapping buttons, chips now include Card), Flyer Palette, Price & Badge, Selected Product Colors (only when a product is selected, + reset), Reset Actions (reset to template palette / reset card backgrounds to white / reset all overrides / apply brand). Removed duplicate card/header/terms fields.
- **Default card background = white, no silent tint, no stale leak:** `applyPaletteToZones` no longer writes card background (auto palette = grid/footer/badge/date only); `createDefaultZones` seeds `globalCardBackground: style.card_bg` so a fresh template is deterministic. `#C61515` stays price-badge fallback-only; explicit colors win.
- **Palette precedence** in `lib/flyer/palette-resolver.ts` verified: user override → template style_json → hero/family-derived → safe fallback.
- **Templates scroll/filter restore:** new `lib/templates-scroll.ts` (sessionStorage `alphenta.templates.scroll.v1`); `TemplatesBrowser` restores scroll+filters on return and snapshots on card open via `TemplateCard.onBeforeNavigate`; direct visits start at top.

Files changed: `components/editor/panels/GridEditor.tsx`, `components/editor/panels/ColorEditor.tsx`, `lib/palette/apply-to-zones.ts`, `lib/sample-templates.ts`, `components/templates-browser/TemplatesBrowser.tsx`, `components/templates-browser/TemplateCard.tsx`; new `lib/templates-scroll.ts`; tests updated/added (`GridEditor.test`, `ColorEditor.test`, `apply-to-zones.test`, `templates-scroll.test`).

Verified: `tsc --noEmit` clean; `next lint --max-warnings=0` clean; focused tests 42/42; full suite 116 files / 756 tests passed. `npm run build` deliberately skipped — a `next dev` server is live on this worktree and a production build would clobber its `.next` dev chunks (standing gotcha); run it after stopping the dev server.

## QA safety: Reset Grid recovery action - 2026-06-24

Branch: `safe/product-position-controls`. UI-only safety recovery. No DB/auth/billing/cache/Supabase migrations/package changes. Do not commit yet.

Fix:
- Added a compact `Reset grid` button beside the applied Quick layout summary in `GridEditor`.
- Clicking it opens a confirmation dialog (`Reset product grid?`) explaining that only product card positions/sizes reset while products, colors, prices, and image settings stay.
- Confirming clears only `ProductState.layout` overrides for products currently in `productGrid.productIds`, then replaces `productGrid.grid_layout` with a fresh `getQuickGridLayout(...)` for the current quick layout/base layout and current product count.
- Preserves product IDs/basket, pricing settings and Price Position, Product Position, image scale/offsets, colors, hero/footer/store settings, and all non-layout product state.

Tests added/updated:
- `components/editor/panels/GridResetControl.test.tsx`: button/confirmation coverage plus reset behavior and preservation checks.
- `components/editor/panels/GridEditor.test.tsx`: confirms Reset Grid appears alongside existing Grid controls while Product Position remains outside Grid.

Verified:
- `npm ls next eslint-config-next`: Next 14.2.35 / eslint-config-next 14.2.35.
- `npx vitest run components/editor/panels/GridEditor.test.tsx components/editor/panels/GridResetControl.test.tsx components/editor/canvas/ProductGridZone.test.tsx lib/grid-layout.test.ts lib/grid-layouts.test.ts`: 5 files / 65 tests passed.
- `npx tsc --noEmit --pretty false`: passed.
- `npm run build`: passed (existing Tailwind `duration-[10s]` ambiguity warning and edge-runtime static-generation warning only).
- Full `npm run test -- --pool=forks --maxWorkers=1`: 115 files / 749 tests passed (jsdom logged existing "Not implemented" navigation/open messages).

## QA fix: grid resize clamp, product pad drag, color swatch smoothing - 2026-06-24

Branch: `safe/product-position-controls`. UI-only interaction fix. No DB/auth/billing/cache/Supabase migrations/package changes. Do not commit yet.

Root cause:
- Grid resize was collision-clamped only on resize stop; the live `onResize` preview still rendered the raw dragged width/height, so the selected card visually expanded into occupied neighbours before the final save. The helper also returned the first wide candidate and could return unclamped boundary anchors.
- Product image position used React state for drag tracking and the thumb intercepted pointer events, so fast drags near edges/corners could lose updates. Reset could race a pending frame.
- Most `ColorEditor` swatches still lacked the preview channel, so fast native color dragging committed every tick and spammed storage/undo.

Fix:
- `fitCellWithoutOverlap` now clamps candidate cells to grid bounds, tests all smaller spans at the same anchor, and returns the largest collision-free rectangle by area without mutating any other card. The old `reflowSlotsWithPinned` export is removed.
- `ProductGridZone` now uses the same fitted layout for live `onResize` preview and final `onResizeStop`, anchored to the selected card's original cell. Resize handles stop at the largest valid size; neighbours keep their exact rects; no reflow, overlap, extra rows, or footer overflow.
- `ProductPositionControl` now uses pad-level pointerdown/move/up with pointer capture, a drag ref, click-through thumb (`pointer-events: none`), keyboard arrow nudges, and a reset path that cancels pending drag state and immediately commits `{ x: 0, y: 0 }`.
- `ColorField` smooth mode now keeps local draft color, rAF-coalesces preview, commits once on release/blur, and uses a short debounce fallback for native color pickers. `ColorEditor` wires `onPreview`/`updateZonesPreview` for pricing, card, grid, footer, hero/date, and text color swatches.

Tests added/updated:
- `lib/grid-layout.test.ts`: dense 5x3 clamp, boundary clamp, largest-safe-area selection, unrelated rect immutability, Banner Breaker stability/no overlap.
- `components/editor/controls/ProductPositionControl.test.tsx`: pad click/drag, corner/back movement, thumb click-through, reset to `{ x: 0, y: 0 }`.
- `components/editor/panels/ColorEditor.test.tsx`: fast swatch preview path avoids localStorage commits until release.
- `lib/product-image-position.test.ts`: missing config safe default and clamp/combine behavior.

Verified:
- `npm ls next eslint-config-next`: Next 14.2.35 / eslint-config-next 14.2.35.
- `npx tsc --noEmit --pretty false`: passed.
- `npm run build`: passed (existing Tailwind `duration-[10s]` ambiguity warning and edge-runtime static-generation warning only).
- Targeted Vitest command: 8 files / 85 tests passed.
- Full `npm run test -- --pool=forks --maxWorkers=1`: 114 files / 747 tests passed.
- Browser smoke: dev-preview editor route renders studio shell, product grid, Products panel, Product image position pad, and price blocks at `http://localhost:3000/studio/weekend-big-deals`. The in-app browser sandbox could not synthesize pointer events, so interaction coverage is from Vitest.

## Fix: stable Grid Edit resize (no more neighbour cropping / broken rows) - 2026-06-24

Branch: `safe/product-position-controls`. UI only — no DB/auth/billing/cache/migrations/package changes. Not production-ready (needs manual studio QA).

Root cause: a previous pass made grid-edit resize call `reflowResize` → `reflowSlotsWithPinned`, which repacked EVERY slot around the resized card and grew extra rows. So resizing one card pushed others into broken/extra rows, cropped them, and destabilised the 5×3 layout (see QA screenshots).

Fix: resize now changes ONLY the selected card's cell.
- New exported pure helper `fitCellWithoutOverlap(layouts, productId, requestedCell, metrics)` in `lib/grid-layout.ts`: shrinks the requested span (width first, then height) until it fits the grid without colliding with any other card; the card's own cell is always free so a 1×1 at its anchor is the guaranteed stable fallback. Never mutates other cards.
- `ProductGridZone.handleResizeStop` now calls `fitCellWithoutOverlap` then `saveLayout(productId, …)` (single-card cell update). Removed the `reflowResize` repack path and the `reflowSlotsWithPinned` import from the component. So: grow into free space when available, otherwise clamp the selected card — neighbours keep their own cells, no broken/blank rows, no cropping, footer untouched, 5×3 preserved. (`reflowSlotsWithPinned` stays in lib, unused, still tested.)
- Move/drag (`handleDragStop`) keeps its existing swap/empty-slot behaviour; only resize changed. Handles/outlines/hint remain editor-only (`selection-chrome`/`product-rnd-handle`/`editor-chrome`), hidden in preview/export.
- Update: the old `reflowSlotsWithPinned` helper was removed in the QA-fix pass above.

Preserved from prior passes (re-verified): Product Position still lives in the Products panel (not Grid); it moves the image inside cards via `object-position`; `#C61515` is still a fallback-only price badge colour; Colours panel overrides still apply.

Files changed: `lib/grid-layout.ts` (+ `grid-layout.test.ts` fit tests), `components/editor/canvas/ProductGridZone.tsx`.

Verified: next/eslint-config-next pinned 14.2.35; `tsc --noEmit` clean; `npm run build` passed (35/35 pages); full `vitest run` 112 files / 738 tests passed.

## Product Position relocation + image-move/cropping fix + control smoothness - 2026-06-24

Branch: `safe/product-position-controls`. UI only — no DB/auth/billing/cache/migrations/package changes. Not production-ready (needs a manual studio visual pass).

- Part 1 (relocate): moved the global Product image position control out of the Grid panel into the Products panel, next to "Image Scale (All Products)". `GridEditor` now shows only Price Position (pricing control); `ProductsEditor` renders `ProductPositionControl` (label "Product image position", helper "Moves product images inside cards. Price and badges stay fixed.", "Reset product position"). Grid panel keeps layout/edit/spacing/card movement only.
- Part 2 (movement/cropping): `ProductCard` now pans the product image with `object-position` (`50% + offset%`) instead of `transform: translate`, so moving it down slides it within the card and is never clipped to nothing by the `overflow-hidden` box (zoom still uses `transform: scale`). Offsets clamp to ±50 → object-position 0–100%. Card, price, MRP, offer badge and name are unaffected; editor preview and export share `ProductCard` so they match.
- Parts 3+4 (smoothness): `ColorField` gained an optional `onPreview` channel — when provided it streams rAF-coalesced previews via `updateZonesPreview` (no undo-history spam) and commits once via `onChange` on release; without it the field keeps its simple synchronous behaviour. `LabeledSlider` gained the same `onPreview` path (rAF preview during drag, commit on Base UI `onValueCommitted`/keyboard). Wired `onPreview` for GridEditor sale/MRP/offer colours + price/MRP/offer badge-size sliders and the ProductsEditor global image-scale slider. Position pads (`ProductPositionControl`/`PricePositionControl`) already used rAF + local draft.
- Part 5 (#C61515): verified `lib/price-badge.ts` `DEFAULT_PRICE_BADGE_COLOR = "#C61515"` is only a `?? fallback` for the price badge (via `normalizePricingSettings`/wrapper/template defaults); explicit template/flyer colours win, and grid/footer/hero do not inherit it. No change needed.

Files changed: `components/editor/panels/GridEditor.tsx`, `components/editor/panels/ProductsEditor.tsx`, `components/editor/canvas/ProductCard.tsx`, `components/editor/controls/ColorField.tsx`, `components/editor/controls/LabeledSlider.tsx`. Tests updated/added: `GridEditor.test.tsx`, `ProductsEditor.test.tsx`, `ProductGridZone.test.tsx`, `ProductCard.test.tsx`, new `lib/price-badge.test.ts`.

Verified: next/eslint-config-next pinned 14.2.35; `tsc --noEmit` clean; `npm run build` passed (35/35 pages); full `vitest run` 112 files / 734 tests passed.

## Fix: product card resize snapping back (reflow neighbours) - 2026-06-24

Branch: `safe/templates-editor-dark-ui-cleanup`. UI only — no DB/security/auth/billing/migrations/package changes. Not production-ready.

Problem: in grid edit mode, enlarging a product card snapped back to its old size. Root cause: `handleResizeStop` saved the new size only if `canPlaceLayout` found no overlap; in a packed grid any enlargement overlaps a neighbour, so it always reverted.

Fix:
- New pure helper `reflowSlotsWithPinned` in `lib/grid-layout.ts`: repacks all slots into the fixed-column grid while keeping the resized ("pinned") card at its requested cell + size; other slots flow into the first free space and the grid grows extra rows when needed, so a resize is never rejected for lack of room. Returns normalized [0,1] non-overlapping cells.
- `ProductGridZone.handleResizeStop`: keeps the simple single-card save when the new size fits; otherwise calls `reflowResize` (active quick layouts) which reflows neighbours and writes the new `grid_layout.cells` (mode → freeform). Falls back to the old revert only if reflow can't produce a full set of cells. Result: enlarging a card now pushes neighbours aside / down instead of snapping back.

Files changed: `lib/grid-layout.ts` (+ `grid-layout.test.ts`: reflow no-overlap / row-growth / shrink tests), `components/editor/canvas/ProductGridZone.tsx`.

Verified (in isolation): `tsc --noEmit` clean for these changes; reflow + grid + palette tests pass (31), editor tests pass (82 earlier). NOTE: a PARALLEL session is editing this same worktree live (it added `RightPanel.tsx` / `UniversalCanvasControls.tsx`, rewrote `GridEditor.tsx` — which clobbered the earlier compact "Grid editing" card — and caused transient `tsc`/`npm run build` failures in files this task never touched: `UniversalCanvasControls.tsx`, `.next/types/.../ai-lab/api/route.ts`). A clean full `npm run build` could not be captured while that session keeps writing. Recommend only one session edits this branch at a time, then re-run the build.

## Regression fixes: palette hue guardrails + grid edit visibility + layout bounds - 2026-06-24

Branch: `safe/templates-editor-dark-ui-cleanup`. UI/palette only — no DB/security/auth/billing/migrations/package changes. NOT production-ready (needs manual studio visual pass).

- Palette (Part 1): fixed `classifyPaletteFamily` in `lib/flyer/palette-resolver.ts` — the red-by-colour heuristic ran *before* category, so a slightly-red template primary forced hygiene/care/cleaning flyers to a red grid/footer. New precedence: (1) cool product categories (hygiene/cleaning/fresh/monsoon) suppress red, (2) a *strongly* red primary (sat>0.4, red hue) is a true red sale, (3) remaining warm/neutral categories (dairy/masala/snacks/warm-grocery), (4) warm-gold/cream primary or sale/festival copy → warm grocery, else generic. Added `guardSurfacePrimary`: when falling back to a template/style colour (NOT a genuine hero-extracted custom palette), the grid/footer surface is snapped back into the family hue lane (cool families never go warm/red; warm families never go cool). Hero-extracted custom palettes are still trusted. Added opt-in diagnostics (`NEXT_PUBLIC_DEBUG_PALETTE=1`) logging slug, paletteSource, family, heroBackground, dominant, surfacePrimary, gridBackground, gridGutter, footerBackground, priceBadgeBackground, reason.
- Grid edit visibility (Part 2): enlarged the resize handle marker (14px, 2px white ring + shadow) so it reads at ~67% zoom; added a subtle dashed cyan "editable" outline on non-selected cards while grid edit mode is on (rendered as `selection-chrome` → export/preview hidden). The selected-card blue outline + the "Grid edit mode: drag to move • resize from corners" hint (editor-only) already shipped in the previous task.
- Layout bounds (Parts 3–4): the grid gutter is part of the layout math (metrics gap + quick-layout half-gutter inset) from the spacing pass; `ProductCard` already keeps price (top-left) and offer/save (top-right) badges in opposite corners with positive margins inside an `overflow-hidden` card, so the card safe-area (Part 6) holds. Added a test asserting the requested quick layouts (uniform/railroad/hero-top-left/twin-peaks/banner-breaker/mosaic/center-stage) produce no negative positions, no overflow of the [0,1] grid, and no card overlap at 15 products.

Files changed: `lib/flyer/palette-resolver.ts` (+ test, 2 new guardrail cases), `app/globals.css`, `components/editor/canvas/ProductGridZone.tsx` (+ test: edit-hint toggle), `lib/grid-layouts.test.ts` (+ bounds/overlap test), `lib/hero-date.ts` (resolveDateBadgeText param widened to optional).

Verified: next/eslint-config-next pinned 14.2.35; `tsc --noEmit` clean; `npm run build` passed (35/35); affected tests 82/82 pass; full `vitest run` 698/699. The one failure — `lib/palette/gemini-review.test.ts` ("skips cleanly when no API key") — is in another session's in-progress `lib/palette/wrapper.ts` enrichment vs its own stale test (I did not author or touch it; it was already failing before this task). Manual visual check still required for Hygiene Care, Weekend Grocery, Weekend Offer Mahotsav, Cooking Oil & Ghee, Dairy & Breakfast.

## Grid edit UX + date badge controls - 2026-06-24

Branch: `safe/templates-editor-dark-ui-cleanup`. UI/UX only — no security/DB/rate-limit/storage/billing/auth, no migrations, no package changes. Not production-ready; needs a manual visual pass in the studio.

- Part A (grid edit handles + hint): styled `.product-rnd-handle` in `app/globals.css` as small blue (#00AEEF) corner/edge markers (react-rnd's handles were invisible). They only show on the selected card in grid-edit mode and are already hidden in export + preview (`body.export-rendering` / `body.flyer-previewing`). Added an editor-only hint banner in `ProductGridZone` ("Grid edit mode: drag to move • resize from corners") shown only while editing (`data-editor-only`, `editor-chrome` → export/preview hidden). Selected-card outline already existed via `SelectionOutline`.
- Part B (compact grid control): added a "Grid editing" card directly under Load Basket in `GridEditor.tsx` — Edit grid / Finish editing toggle (reuses `setGridEditing`), a "{columns} columns · {n} products" summary, and a compact Quick layout `<select>` reusing `QUICK_GRID_LAYOUTS` + `applyQuickLayout` (no duplication of the full quick-layout section, which stays below).
- Part C (date range controls): extended `DateContainerSettings` with optional `mode`/`preset`/`start_date`/`end_date`/`text_override` (all optional → old flyers unaffected). New `lib/hero-date.ts` helpers: `formatDateRange` ("25 Feb – 02 Mar 2024", collapses same-month, includes both years across a boundary), `resolvePresetRange` (today / weekend / this-week), `resolveDateBadgeText` (override → mode → legacy `text`). `TextEditor` now offers Today / Weekend / This week / Custom range + start/end pickers + a live "Shows:" preview, with the old free text moved to a collapsed "Advanced custom label". The rendered `text` stays the single source of truth (kept in sync), so export and old flyers render unchanged; inline canvas date edits persist as a custom override.
- Part D (palette-aware date badge): `HeroZone` already defaulted the badge to the resolved palette (`dateBadgeBackground`/`dateBadgeText`); now user colors only win when `background_color_override`/`text_color_override` are set. `TextEditor` color pickers set those flags and offer "Use template colors" to revert to palette. Editor and export share `HeroZone`, so they match.

Files changed: `lib/types.ts`, `lib/hero-date.ts` (+ `lib/hero-date.test.ts` new), `components/editor/panels/TextEditor.tsx` (+ test), `components/editor/canvas/HeroZone.tsx` (+ test), `components/editor/canvas/ProductGridZone.tsx`, `components/editor/panels/GridEditor.tsx`, `app/globals.css`.

Verified: `npm ls` next/eslint-config-next still 14.2.35; `tsc --noEmit` clean; `npm run build` passed (35/35 pages); affected tests (hero-date, TextEditor, HeroZone, GridEditor, ProductGridZone) 65/65 pass. Full `vitest run` = 694/695; the single failure is `lib/palette/gemini-review.test.ts` ("skips cleanly when no API key"), which lives in `lib/palette/*` code that a concurrent process modified during this session (I did not author or touch it — it passed earlier this session before those external edits). NOTE: the working tree currently contains many files modified outside this task by a parallel process.

## Product-grid gutters: cards no longer touch (paper-scaled spacing) - 2026-06-22

Branch: `safe/templates-editor-dark-ui-cleanup`. UI/layout only — no basket/product data, DB, security, auth, or billing changes.

Problem: product cards in the Flyer Studio canvas touched edge-to-edge (especially Quick Layouts), so the grid looked flat/cramped vs the Flyerworks reference (visible colored gutters between cards).

Root cause: of the four `ProductGridZone` render paths, the uniform CSS grid, the mixed grid, and the drag/metrics path already apply the gap, but the **quick-layout cell path placed cells at full-cell `%` size with no gap**, so cards tiled flush.

What was done:

- New `lib/flyer/grid-spacing.ts`: `resolveGridGutter(paperSize, cardSpacing)` (paper-scaled gap — A5 ×0.7, A4 ×1, A3 ×1.35, Social ×1, clamped 3–40px; the "Card spacing" slider stays the base) and `resolveGridOuterPadding(paperSize)` (A5 8 / A4 12 / A3 14 / Social 12 px).
- `components/editor/canvas/ProductGridZone.tsx`: one resolved `gutter` now drives the grid metrics (so drag/resize snap accounts for the gap), the uniform CSS grid `gap`, and the mixed grid `gap`. Quick-layout/cell cards are inset by a half-gutter on every side (inner padding, box-border) so adjacent cards leave a full gutter of grid background between them — the slot `%` positions are unchanged, so quick-layout positioning/tests are unaffected. The section gets paper-scaled outer `padding`, and the inner grid area paints `var(--flyer-grid-gutter)` so the resolved palette gutter (not a fixed red) shows between cards.
- Editor preview and export are the same component (`CanvasPreview` → `ProductGridZone`, `body.export-rendering`), so PNG/PDF export matches the editor exactly. Edit handles still sit on the cell boundary (the snap unit); add-product slots and 15-product layouts stay clean.

Files changed: `lib/flyer/grid-spacing.ts` (new) + `lib/flyer/grid-spacing.test.ts` (new), `components/editor/canvas/ProductGridZone.tsx`.

Verified: `tsc --noEmit` clean; `npm run build` passed (35/35 pages); `vitest run` 108 files / 673 tests passed (incl. ProductGridZone, grid-layout(s), sample-templates, new grid-spacing). Live studio screenshot not run (studio preview is flaky headless per project notes); recommend a quick manual visual pass across A5/A4/A3/Social + a Quick Layout before merge.

## Public home hero: animated "flyer assembling" visual (CSS-only) - 2026-06-22

Branch: `safe/templates-editor-dark-ui-cleanup`. UI only — no deps, no DB/security/auth/billing.

What was done:

- New `components/landing/FlyingFlyerHero.tsx` — a decorative, server-safe (no hooks), `aria-hidden`, `pointer-events-none` right-side visual: a tilted red-outlined flyer card (hero strip + 3×2 mini product-card grid with price-badge circles + footer line), 2 translucent offset sheets behind it, a red radial glow + dot texture + soft diagonal lines backdrop, and 4 floating outline-flyer particles (desktop only). Conveys flyer creation / speed / offers / product-grid auto-assembly with a premium dark feel.
- All animation is CSS keyframes added to `app/globals.css` (`hero-*`): a one-time `hero-assemble` entrance on the card, staggered `hero-cell-in` for the grid (auto-assembly hint), gentle infinite `hero-float`, `hero-edge-glow`, `hero-glow-breathe`, and `hero-particle-rise`. Transform/opacity only (GPU-friendly), no JS, no new packages.
- `prefers-reduced-motion: reduce` disables every hero animation (`!important`) and hides the particles; base CSS resolves to the fully-composed static flyer so reduced-motion users still see a complete visual.
- `app/page.tsx`: section made `relative`, hero mounted as a `z-0` layer behind the `z-10` text (text constrained to `lg:max-w-2xl`), so no layout shift and the existing `overflow-hidden` clips it (no horizontal scroll). Hero copy refined to: "Turn supermarket products into WhatsApp-ready offer flyers in minutes — with real product images, reusable templates, prices, and store branding." Headline/label/CTAs unchanged.
- Responsive: desktop (lg+) = right ~50%; tablet/mobile = softer behind-text layer (`opacity-50 sm:opacity-70`) with particles hidden below `lg`.

Files changed: `components/landing/FlyingFlyerHero.tsx` (new), `app/globals.css`, `app/page.tsx`.

Verified: `tsc --noEmit` clean; `vitest run` 105 files / 654 tests passed. `npm run build` could NOT be completed in this session — the machine had only ~2.3–2.75 GB free RAM and the Next build worker OOM'd (`FATAL ERROR: Zone Allocation failed - process out of memory`) at the compile step on every attempt; this is an environment memory condition, not a code issue (the same build passed earlier this session and tsc is clean). Re-run `npm run build` once more RAM is free. Live browser screenshot also skipped (port 3000 was held by the user's main-checkout dev server).

## UI Cleanup Pack: Templates speed, Editor QR toggle, Dark product cards, Library clutter - 2026-06-22

Branch: `safe/templates-editor-dark-ui-cleanup` (from clean `main`). UI/perf only — no DB/security/auth/billing/migrations touched.

What was done:

- Part A (Templates load + fallback): `TemplateCard` now shows a shimmer skeleton until the optimized 640px thumbnail decodes (was bare grey `bg-muted`), and renders a **branded fallback** (gradient + store icon + name) when every image source fails instead of hiding the card — so templates stay selectable and there are no permanent blank grey cards. Existing next/image + lazy IntersectionObserver + `priority={index<4}` first-row eager loading retained. No flyer/export hero resolution changed.
- Part B (QR/Maps toggle): removed the "QR / Google Maps placeholder visible" Toggle from `StoreEditor.tsx`. The `footer.qrVisible` data field is kept (defaults false everywhere; old flyers don't crash) and `FooterZone` still honors it — the control is just no longer surfaced, and exports stay QR-free by default.
- Part C (dark product cards): `ProductLookupDialog` (Add Products to Basket) cards now use theme-aware `bg-card`/`border-border` with a `bg-[#ED1648]/10` selected tint (was `bg-white`/`bg-red-50`), readable `text-muted-foreground`/`text-foreground` (was `text-[#2D3340]`), and theme-aware filter selects/density toggles. Library cards: image well checkerboard now has a dark variant, the select button + selected basket bar + add-to-basket dialog select use theme tokens. Light mode unchanged.
- Part D (Library clutter): shrank the oversized title row (text-3xl→text-xl, tighter subtitle) and capped the quick-category chips to the first 5 (Popular + 5) with a "More"/"Less" toggle; the rest collapse, and the existing "More Categories" dropdown is kept. Product grid moves higher; search + brand/category/source/sort/density filters all stay in the compact sticky row.

Files changed:

- `components/templates-browser/TemplateCard.tsx` (+ `TemplateCard.test.tsx` updated: fallback instead of hide)
- `components/editor/panels/StoreEditor.tsx`
- `components/product-lookup/ProductLookupDialog.tsx`
- `app/(app)/library/page.tsx`

Verified:

- `npm ls next eslint-config-next` → `next@14.2.35`, `eslint-config-next@14.2.35` (unchanged).
- `npx tsc --noEmit --pretty false` passed.
- `npm run build` passed (clean `.next`).
- `npx vitest run` (full): 105 files, 653 tests passed.
- Visual verification: via build + tests (no live preview run — image-heavy pages are flaky under headless screenshot here); a quick human visual pass on Templates / Add-Products modal / Library in dark mode is recommended before merge.

## DB + Security Production Readiness Pass - 2026-06-22

What was done:

- DB performance: read the `search_product_images` RPC and found the slow text predicate — a non-indexable `category ilike '%q%'` branch plus per-column ilikes that are redundant with `search_text`. Authored a drop-in optimization (same 7-arg signature, identical ranking/sort/total_count) collapsing the predicate to `search_text`-only fuzzy + substring + word branches, all GIN-index-backed. Proved via `EXPLAIN` that the plan is now a `BitmapOr` over the trigram/tsvector indexes (no seq scan). Replaced the 10k-row facets route scan with a SQL aggregate RPC `image_bank_facets()` (route falls back to old read if RPC absent). Added an optional `(basket_id, position)` basket index.
- Security (code): added `lib/server/env-guard.ts` (production gate that throws if `NEXT_PUBLIC_DEV_PREVIEW=1` in prod; wired into `getServerSupabase()` + `instrumentation.ts`), `lib/server/request-guards.ts` (shared in-memory rate limit + JSON body caps), `lib/server/admin.ts` (template-admin allowlist), `lib/server/fetch-timeout.ts` (AbortController timeouts on Gemini/remove.bg). Applied guards to image-bank search/facets/library, baskets (+items), flyers/create, match-images, inventory bulk-insert, templates/palette. Hardened inventory bulk-insert (auth required, HIGH-1), template palette save (admin-only, HIGH-2), remove-bg (user-scoped path, HIGH-3), auth callback (removed PII/provider-detail logs), provider error responses (no raw leak).
- Security (live verify on same-schema proxy `alphenta-flyer-studio-test`): confirmed RLS enabled + owner-scoped on all private tables, templates public-read-only. Found + fixed a real hole — `image_bank` had RLS disabled with anon/authenticated write grants; new migration enables RLS + public-read + revokes writes, validated as `anon` (read ✓, insert → 42501 denied). Pinned function `search_path` (advisor warnings cleared). Captured storage bucket posture.
- The live app DB (`ktlosjkidtwypppohiuf`) was NOT reachable by this session's token, so migrations are proxy-validated but NOT applied to live; exact apply+verify SQL is in `artifacts/db-production-readiness/live-verify-and-apply.sql`.

Files changed:

- New: `lib/server/env-guard.ts`, `lib/server/request-guards.ts`, `lib/server/admin.ts`, `lib/server/fetch-timeout.ts`, `instrumentation.ts`, plus tests `lib/server/*.test.ts`, `app/api/image-bank/facets/route.test.ts`, `app/api/baskets/[id]/route.test.ts`, `app/api/credits/use/route.test.ts`.
- Edited: `next.config.mjs`, `lib/supabase/server.ts`, `lib/ai-lab/gemini-client.ts`, `app/auth/callback/route.ts`, and routes under `app/api/{image-bank,baskets,flyers,match-images,inventory,templates,remove-bg,generate-template}`; updated tests for inventory bulk-insert / palette / remove-bg.
- New migrations: `20260622130000_image_bank_facets_rpc.sql`, `20260622131500_search_product_images_optimize.sql`, `20260622132000_image_bank_enable_rls_public_read.sql`, `20260622132500_harden_function_search_path.sql`, `20260622133000_basket_items_basket_position_idx.sql`.
- Reports: `artifacts/db-production-readiness/report.md` (+ `live-verify-and-apply.sql`), `artifacts/security-audit-pre-deploy/security-report.md` (§18).

Verified:

- `npm ls next eslint-config-next` → `next@14.2.35`, `eslint-config-next@14.2.35` (unchanged).
- `npx tsc --noEmit --pretty false` passed.
- `npx vitest run` (full): 105 files, 653 tests passed.
- All 5 new migrations applied + validated on the `alphenta-flyer-studio-test` proxy (seed data removed afterward); Supabase security advisor ERROR (image_bank RLS) and 3 search_path WARNs cleared.
- `npm run build` NOT run: dev servers were live on :3000/:3001 and the project gotcha forbids building over a running dev server. Run after stopping them.

Live apply (2026-06-22, manual SQL path — operator ran SQL in Supabase editor):

- `image_bank` public write/delete/truncate risk: **FIXED on live `ktlosjkidtwypppohiuf`**. Live already had RLS + public SELECT policy, so the full `20260622132000` was NOT used; instead `20260622140000_image_bank_revoke_public_writes.sql` revoked anon/authenticated write privileges. After: anon → SELECT only, authenticated → SELECT only, service_role → full (unchanged); `search_product_images('dahi',…)` still returns 20 rows.
- #4 search_path hardening: **applied + verified live** — `basket_items_touch_updated_at`, `image_bank_compose_search_text`, `image_bank_set_catalog_fields` all now show `search_path=public`.
- #1 facets RPC: **applied + verified live** — `image_bank_facets()` returned category_count=26, brand_count=1341, total=5315, matching live `image_bank` active_count 5315 exactly; `search_product_images('dahi',…)` still 20 rows after apply.
- Live search after fixes: still working. Storage policies: not changed. #2 search RPC optimization: not applied. #5 basket index: not applied. Production-ready: not claimed (production hardening improved).
- New migration file added: `supabase/migrations/20260622140000_image_bank_revoke_public_writes.sql`.

Remaining (needs live DB access):

- Apply the remaining migrations on live `ktlosjkidtwypppohiuf` (backup current function via `pg_get_functiondef` → #2 search optimize; then #5 via `CREATE INDEX CONCURRENTLY`) and capture before/after `EXPLAIN ANALYZE` timings.
- Confirm live storage posture for `store-uploads` / `flyers-generated` (private + signed URLs vs intended public).
- Replace in-memory rate limiting with a durable shared store for true multi-instance production.

## DB Index Performance Audit - 2026-06-22

What was done:

- Audited current DB/query performance for image-bank search, facets, basket loading, My Flyers/Studio load, templates, and product lookup.
- Measured live Supabase Data API row counts and timings using service-role auth without printing secrets.
- Confirmed direct SQL/`EXPLAIN ANALYZE` is blocked from this workspace: no DB URL/password, no `psql`, Supabase CLI link lacks privileges, and PostgREST plan output is disabled.
- Found the measured slow path is text search through `public.search_product_images(...)` (~390-431 ms median for text terms) while basket/flyer/template/product reads are ~30-65 ms median.
- Added one focused migration index matching the RPC predicate `coalesce(search_text, '') % q`: `image_bank_active_search_text_coalesce_trgm_idx`.
- Wrote `artifacts/db-index-performance-audit/report.md` with row counts, index inventory, route query shapes, timings, migration rationale, and manual production SQL.

Files changed:

- `supabase/migrations/20260622054541_performance_indexes.sql`
- `artifacts/db-index-performance-audit/report.md`
- `docs/PROGRESS.md`

Verified:

- `npm ci` completed in the isolated worktree. It reported existing audit advisories; no audit fix was run.
- `npm ls next eslint-config-next` passed and confirmed `next@14.2.35` plus `eslint-config-next@14.2.35`.
- `npx tsc --noEmit --pretty false` passed.
- `npm run build` passed with existing Tailwind `duration-[10s]` ambiguity and edge-runtime static-generation warnings.

## AI Lab Production-Safe Curated-Hero-First Flow - 2026-06-16

Problem: live AI hero generation was the default path but its quality is inconsistent and can make a flyer look worse (generic/weak image, wrong locked category — e.g. a personal-care + Valentine prompt still locking Daily Staples).

Change: curated hero templates are now the default, production-safe path. Live AI image generation is an opt-in Beta, OFF by default.

- New `lib/ai-lab/curated-heroes.ts`: a self-contained curated hero library with guaranteed coverage (>=3 heroes) for personal care, snacks, daily staples, cleaning, fresh produce, dairy/breakfast, beverages, mixed hypermarket; festival grocery shipped as a theme on mixed. `matchCuratedHeroes()` is category-strict (a personal-care basket only ever returns personal-care heroes) and re-ranks within the category by occasion detected from the prompt (Valentine, festival, monsoon, summer, match, weekend, school). Returns 3–6 options + a recommended hero + a matching palette. Hero image URLs use the existing deterministic `heroImage()` source — no live AI call.
- `lib/ai-lab/prompt-builder.ts`: exported `deriveBasketLockCategory()` (and `mapDominantToLock`) so the AI Lab category chip auto-selects the basket's dominant supermarket category. The user prompt is never an input to category derivation, so an occasion like "Valentine's Day" cannot flip a personal-care basket to a grocery hero.
- `app/(app)/ai-lab/page.tsx`: category chip auto-selects from the basket; a "Recommended heroes" panel shows matched curated heroes (best auto-selected, user can switch); the AI checkbox is relabeled **Generate custom AI hero image (Beta)** with helper "Best for experimentation. Curated heroes are more reliable for production flyers." and stays OFF by default; the curated hero drives the preview + Cook (image + matching palette); the AI Beta path keeps the QA checklist + "Regenerate cleaner" chips and adds a "Use curated hero instead" escape hatch; "Recommended heroes" and "Generated Images" are separate sections.
- Controlled-overlay behaviour preserved: curated heroes are text-free backgrounds and the assembled flyer keeps the app-rendered hero overlay off, so there is no duplicate overlay and Marathi/Hindi titles stay app-rendered.

Verification:

- `npx tsc --noEmit` passed.
- `npm run test -- "app/(app)/ai-lab" "components/ai-lab" "lib/ai-lab"` passed: 18 files / 157 tests.
- `npm run test` passed: 84 files / 569 tests.
- `npm run build` passed (33 static pages; `/ai-lab` route built). One transient stale-`.next` collect-page-data error cleared on a clean retry.

Artifacts: `artifacts/ai-lab-curated-hero-first-flow/` (`qa-results.json`, `MANUAL-QA.md`). Pixel screenshots require a live authenticated Pro session and are captured manually per `MANUAL-QA.md`.

## AI Hero Category + Language Lock - 2026-06-15

What Was Done:

- Fixed wrong-category / wrong-language AI hero generation (e.g. "weekend offer on daily staple" had
  produced cosmetics in a jewellery/beauty-mall background with Devanagari pack text).
- Raw user text no longer drives the image prompt. A canonical supermarket category + flyer language
  are derived deterministically (no AI) and injected as positive + negative prompt blocks.
- Category lock: `lib/ai-lab/hero-category-rules.ts` — 7 categories with trigger/allowed/blocked visuals;
  `deriveHeroCategory` priority basket > chip > product names > description; `GLOBAL_HERO_NEGATIVE`
  blocks cosmetics/jewellery/mall/salon/fashion/electronics on every hero.
- Language lock: `lib/ai-lab/hero-language-rules.ts` — English default; English negatives include
  "No Hindi text / No Marathi text / No Devanagari script / No Gujarati script"; Marathi only when
  `flyer.language === "mr"`.
- Wired into `buildHeroImagePrompt`; removed the old positive enumeration of "beauty/personal care"
  so non-personal-care heroes never name those outside negatives.
- UI: AI Lab category chips (locks the hero), helper text, and an 8-point preview checklist. Category
  strictness is always ON via the lock.

Verified:

- `npx tsc --noEmit` passed.
- `npm run test` passed: 80 files, 536 tests (22 new), covering all 10 required behaviors.
- `npm run build` passed.

Remaining: prompt-level lock only (image model can still drift; app renders title/products/footer);
Hindi flyers use the English text-free image branch; live provider QA not run (no keys here).

## Inventory-First Price Memory + CSV Import - 2026-06-15

What Was Done:

- Inventory is now the store-specific price source. A sale price/MRP/unit entered once in a basket is
  remembered on the store inventory and auto-fills the next time that product is added to any basket.
- Deterministic only — no AI. Product-name normalization (`lib/product-normalize.ts`) + matching by
  image_bank_id → barcode → SKU → normalized name (`lib/inventory-price-memory.ts`).
- Save-back rules: never overwrite a valid inventory price with a blank; only valid sale price (>0)/
  MRP (>0)/unit are written; `price_source` + `last_price_updated_at` are stamped; a "Price saved to
  inventory for next time." toast confirms. Global product library prices are never mutated.
- CSV import rewritten to MERGE against stored inventory: update matches, create new, skip invalid rows
  with reasons, and show a summary (processed/created/updated/skipped/needs-review) + "Download sample CSV".
- Schema forward-compat: `2026_06_inventory_price_memory.sql` adds `barcode`, `image_bank_id`,
  `price_source`, `last_price_updated_at` to `products` (MVP remembers prices client-side).

Verified:

- `npx tsc --noEmit` passed.
- `npm run test` passed: 77 files, 514 tests (36 new).
- `npm run build` passed.
- E2E (desktop-chrome, dev-preview): inventory-import, inventory, and new inventory-price-memory specs
  pass; screenshots + `qa-results.json` saved under
  `artifacts/inventory-first-price-memory-csv-import/`.

## AI Lab Basket-Locked Market House Style Prompt - 2026-06-15

What Was Done:

- Added structured AI Lab hero prompt recipes so basket products/category control the generated hero before market, style controls, user prompt, and seasonal context.
- Added dominant basket category detection for beauty/personal care, soap/shampoo/hygiene, snacks/biscuits, tea/coffee/breakfast, pantry staples, atta/rice/dal, oil/ghee, dairy/breakfast, cleaning/home care, fresh produce, beverages, festival grocery, monsoon essentials, and mixed hypermarket.
- Defaulted the image prompt market to India and added explicit Indian supermarket/kirana/hypermarket localization while rejecting global/foreign supermarket looks and fake chain/staff branding.
- Added internal Alphenta house-style presets: Flash Sale Grocery Energy, Beauty & Hygiene Premium Flash, and Super Savings Ride / Motion Hero. Presets guide quality/composition but user-requested styles still influence mood, palette, lighting, and creative treatment.
- Strengthened fake-brand safety: generic unbranded Indian FMCG-style pack shapes only, no exact real branded packaging, no fake logos, no invented labels, no store branding.
- Replaced cleanup regeneration actions with the strict requested set and mapped them to structured reasons: `basket_strict`, `no_brand_logos`, `products_only`, `less_clutter`, `indian_market_style`, `reference_style`, and `title_safe`.
- Stored cleanup regenerate reason metadata in local generated hero history.
- Added the future training/fine-tuning roadmap note only; no fine-tuning or training system was built.

Verified:

- Focused AI Lab suite passed: 13 files, 109 tests.
- `npx tsc --noEmit` passed.
- `npm run test` passed: 74 files, 483 tests.
- `npm run build` passed.
- Dev-preview QA passed at `http://localhost:3004/ai-lab` with deterministic image-provider mocking and prompt-debug output from the real prompt builder.

Artifacts:

- `artifacts/ai-lab-basket-locked-market-house-style/bea-basket-personal-care-generated.png`
- `artifacts/ai-lab-basket-locked-market-house-style/biscuit-basket-snack-generated.png`
- `artifacts/ai-lab-basket-locked-market-house-style/regenerate-basket-strict.png`
- `artifacts/ai-lab-basket-locked-market-house-style/prompt-debug-market-category-style.json`
- `artifacts/ai-lab-basket-locked-market-house-style/cooked-basket-locked-editor.png`
- `artifacts/ai-lab-basket-locked-market-house-style/qa-results.json`

## AI Lab Generated Flyer Palette And Price Color Fix - 2026-06-15

What Was Done:

- Added complete coordinated palette handling for AI-generated flyers: primary/accent/header, product area, card backgrounds, grid borders, price/discount/MRP/date badges, and footer background/text/accent.
- Kept palette sections matching but non-identical, using category-aware tints/shades instead of one flat color or generic all-white AI grids.
- Normalized AI palette fields and legacy editor aliases so `grid_bg`, `card_bg`, `footer_bg`, and descriptive fields like `product_area_background_color` all resolve into the same editor zones.
- Added category fallback palettes for beauty/personal care, monsoon/Holi, snacks/biscuits, oil/ghee, fresh produce, dairy/breakfast, cleaning/home care, pantry/staples, and general supermarket flyers.
- Updated AI assembly so product grid/card/footer/badge colors are written into the same zone fields normal templates use.
- Fixed Colors panel mapping so AI flyer price badges, discount badges, MRP badges, product area, card background, global card background, grid border, and footer colors update immediately.
- Fixed local AI flyer reload precedence so edited saved colors are not overwritten by stale AI handoff data.
- Added export-path coverage confirming exported PNG/PDF capture uses the edited flyer DOM colors.

Verified:

- Focused AI palette/control/persistence/export suite passed: 10 files, 115 tests.
- `npm run test` passed: 74 files, 468 tests.
- `npx tsc --noEmit` passed.
- `npm run build` passed.
- `NEXT_PUBLIC_DEV_PREVIEW=1 npm run start -- -p 3001` returned HTTP 200 for `/ai-lab` after a fresh build.
- Manual Playwright QA confirmed themed grid/cards/footer, color editability, reload persistence, and app-rendered product grid/footer separation.

Artifacts:

- `artifacts/ai-lab-generated-flyer-palette-price-color-fix/ai-flyer-themed-grid-before.png`
- `artifacts/ai-lab-generated-flyer-palette-price-color-fix/price-badge-color-edit.png`
- `artifacts/ai-lab-generated-flyer-palette-price-color-fix/product-area-bg-edit.png`
- `artifacts/ai-lab-generated-flyer-palette-price-color-fix/card-background-all-edit.png`
- `artifacts/ai-lab-generated-flyer-palette-price-color-fix/footer-bg-edit.png`
- `artifacts/ai-lab-generated-flyer-palette-price-color-fix/reopened-ai-flyer-colors-persist.png`
- `artifacts/ai-lab-generated-flyer-palette-price-color-fix/qa-results.json`

## AI Lab Image Quality, Brand Safety, And Reveal Effect - 2026-06-15

What Was Done:

- Added strict brand/logo safety to AI hero prompts: no D-Mart/Reliance/Big Bazaar/More/Star Bazaar-style chain branding, no staff uniform logos, no fake FMCG logos, no store identity, and plain unbranded clothing if people are explicitly selected.
- Made selected basket products the primary source of truth for hero image context; basket product names now drive dominant category inference ahead of vague user prompts.
- Strengthened category consistency for beauty/personal care, snacks/biscuits, pantry/staples, oil/ghee, dairy/breakfast, cleaning/home care, festival grocery, monsoon essentials, and mixed supermarket baskets.
- Switched product visuals toward safe generic Indian FMCG pack shapes, shelf/counter scenes, and category cues instead of invented readable product labels.
- Added a full negative constraint block covering logos, prices, phone/address, QR, footer, product grid, side borders, blank strips, duplicates, unrelated categories, fake logos, unreadable text, and bad Devanagari text.
- Kept Marathi/Hindi hero prompts text-free or minimal-text so localized typography can be app-rendered with real fonts later.
- Added generation timer text, `This can take 20-60 seconds.`, and a reveal/skeleton overlay in the 16:9 preview while generation runs.
- Kept the previous generated image visible during regeneration.
- Added the lightweight post-generation QA checklist and contextual cleanup actions: `Regenerate cleaner`, `Remove people`, `Products only`, `Make typography stronger`, `Match basket category better`, `Use basket products more strictly`, `Less clutter`, and `No brand logos`.
- Fixed a cooked-editor guard so a missing optional AI subheadline/date field cannot crash `HeroZone` and blank the Studio route.

Verified:

- Focused AI Lab/editor suite passed: 14 files, 107 tests.
- `npx tsc --noEmit` passed.
- `npm run test` passed: 74 files, 458 tests.
- `npm run build` passed.
- Dev-preview QA passed at `http://localhost:3002/ai-lab`; `qa-results.json` confirms premium image generation, basket product handoff, strict regeneration, visible QA checklist, and Studio shell/hero rendering.

Artifacts:

- `artifacts/ai-lab-image-quality-brand-safety-reveal/ai-lab-generating-timer.png`
- `artifacts/ai-lab-image-quality-brand-safety-reveal/ai-lab-reveal-effect.png`
- `artifacts/ai-lab-image-quality-brand-safety-reveal/generated-beauty-safe-hero.png`
- `artifacts/ai-lab-image-quality-brand-safety-reveal/contextual-regenerate-actions.png`
- `artifacts/ai-lab-image-quality-brand-safety-reveal/cooked-safe-hero-editor.png`
- `artifacts/ai-lab-image-quality-brand-safety-reveal/qa-results.json`

## AI Lab Generation UX And Prompt Quality Polish - 2026-06-15

What Was Done:

- Moved the main image generation button into the Step 3 image preview card so it is visually connected to the 16:9 hero preview.
- Updated generation labels to `Generate Hero Image`, `Generating Hero Image...`, and `Generate Another Version`.
- Kept final assembly separate as `Cook into Alphenta Flyer Studio`, shown only after accepting an AI hero or when the free-background path is ready.
- Added three fast image direction controls: `Hero style`, `Vibe`, and `Text style`, with smart defaults from prompt/category/basket/language.
- Expanded short owner-friendly prompts into stronger internal supermarket hero prompts using selected direction choices, visible products, category cues, palette guidance, and the fixed 16:9 hero-only rule.
- Added Marathi/Hindi handling that avoids direct Devanagari text generation and prefers minimal/no text hero artwork with a safe area for app-rendered localized text.
- Replaced generic improve chips with contextual chips for beauty, Holi, snacks/biscuits, oil/ghee, monsoon, and grocery prompts.
- Added staged Cook loading states and a double-click guard.
- Added category palette fallback matching for grid background, card borders, price/offer badges, footer background, and footer accents.

Verified:

- Requested AI Lab/components/billing suite passed: 14 files, 102 tests.
- `npm run test` passed: 74 files, 455 tests.
- `npx tsc --noEmit` passed.
- `npm run build` passed.
- Dev-preview QA passed at `http://localhost:3001/ai-lab`; Browser screenshot capture timed out, so Playwright Chromium saved the artifact screenshots.

Artifacts:

- `artifacts/ai-lab-generation-ux-prompt-quality-polish/ai-lab-direction-questions.png`
- `artifacts/ai-lab-generation-ux-prompt-quality-polish/generate-button-near-preview.png`
- `artifacts/ai-lab-generation-ux-prompt-quality-polish/beauty-generated-hero.png`
- `artifacts/ai-lab-generation-ux-prompt-quality-polish/contextual-improve-chips.png`
- `artifacts/ai-lab-generation-ux-prompt-quality-polish/cook-loading-state.png`
- `artifacts/ai-lab-generation-ux-prompt-quality-polish/cooked-flyer-editor-palette.png`
- `artifacts/ai-lab-generation-ux-prompt-quality-polish/qa-results.json`

## AI Lab Generated Hero History - 2026-06-15

What Was Done:

- Added a simple `Generated Images` section inside AI Lab.
- Recent generated hero cards show a 16:9 thumbnail, prompt text, language, created time, and `Generated` / `Used in flyer` status.
- `Use this image` restores the stored generation payload into the Step 3 preview, marks it accepted, and enables `Cook into Flyer Studio`.
- `Regenerate` reuses the old prompt, language, and basket payload, generates a new version, and keeps the old card.
- `Remove` deletes the recent image card and stored payload.
- Persisted lightweight history in localStorage with a 12-item cap and dedupe; stored reusable payloads in the existing AI Lab IndexedDB handoff database with localStorage fallback.
- Cooking a selected history image marks it `Used in flyer` and records the local generated flyer id.
- Kept the MVP simple: no new table, no media library, no unrelated Library changes.

Verified:

- Focused hero-history tests passed: 2 files, 13 tests.
- Broader AI Lab suite passed: 13 files, 65 tests.
- `npm run test` passed: 73 files, 427 tests.
- `npx tsc --noEmit --pretty false` passed.
- `NEXT_PUBLIC_DEV_PREVIEW=1 npm run build` passed.
- Production-preview QA passed at `http://localhost:3001/ai-lab`; `qa-results.json` confirms refresh persistence, use/cook selection, used status, regenerate prompt reuse, and 15-item basket handoff.

Artifacts:

- `artifacts/ai-lab-generated-hero-history/generated-images-section.png`
- `artifacts/ai-lab-generated-hero-history/generated-images-after-refresh.png`
- `artifacts/ai-lab-generated-hero-history/selected-history-image-preview.png`
- `artifacts/ai-lab-generated-hero-history/studio-opened-with-selected-hero.png`
- `artifacts/ai-lab-generated-hero-history/used-in-flyer-status.png`
- `artifacts/ai-lab-generated-hero-history/regenerated-version-added.png`
- `artifacts/ai-lab-generated-hero-history/qa-results.json`

## Data Integrity Save Reliability Fix - 2026-06-14

What Was Done:

- Added a reliable dirty-navigation guard for basket create/edit on internal app links.
- The basket guard shows `Save basket before leaving?` with `Save and leave`, `Leave without saving`, and `Cancel`.
- `Save and leave` now awaits successful server save before navigating; failed saves show an error and keep the user on the basket page.
- Basket draft fallback remains for recovery, but it no longer masquerades as a confirmed server save.
- Flyer autosave now writes the full editor snapshot to the existing `flyers` table when Supabase is available: product states, zones, grid layout, title, language, hero image, palette/style settings, store overrides, and text/date settings.
- Manual flyer Save writes to the server, preserves the existing version-snapshot path, and clears dirty state only after success.
- Server save failure keeps dirty state, writes the local fallback, and shows `Saved locally. Server save failed.`
- Top bar save state now reports `Saved`, `Saving...`, `Saved locally`, `Save failed`, or `Unsaved changes`.
- Storage events no longer blindly reinitialize the current editor; same-flyer cross-tab changes show a reload banner and `Keep editing` leaves the current in-memory edit alone.

Verified:

- Focused data-integrity tests passed: basket leave guard, flyer autosave/server failure, flyer DB snapshots, top bar states, and storage-event regression.
- `npx tsc --noEmit --pretty false` passed.
- `npm run test` passed: 72 files, 420 tests.
- `npm run build` passed.
- `NEXT_PUBLIC_DEV_PREVIEW=1 npm run start -- -p 3001` ran successfully for production-preview QA.

Artifacts:

- `artifacts/data-integrity-save-reliability-fix/qa-results.json`
- `artifacts/data-integrity-save-reliability-fix/basket-leave-guard.png`
- `artifacts/data-integrity-save-reliability-fix/basket-save-error-state.png`
- `artifacts/data-integrity-save-reliability-fix/flyer-saving-status.png`
- `artifacts/data-integrity-save-reliability-fix/flyer-saved-locally-status.png`
- `artifacts/data-integrity-save-reliability-fix/storage-conflict-banner.png`
- `artifacts/data-integrity-save-reliability-fix/my-flyers-reopen-after-autosave.png`

## AI Lab Hero Preview + Palette Flow - 2026-06-14

What Was Done:

- Changed AI Lab from direct-to-editor generation to a preview-first hero workflow.
- Premium AI image requests now show the generated 16:9 hero image inside AI Lab before Studio opens.
- Added Regenerate, Improve prompt suggestion chips, Use this image acceptance, and `Cook into Alphenta Flyer Studio` final handoff.
- Final Studio handoff is blocked until the premium generated hero is accepted.
- Added the fixed hero-only supermarket prompt rule and stronger negative constraints: no full flyer, no product grid, no footer, no store details, no prices, no phone/address, no watermark, no side borders, no blank strip.
- Added normalized AI palette handling for grid background, card background, grid border, price badge, discount badge, date badge, footer background, footer text, and footer accent.
- Assembled AI flyers keep the generated image scoped to the hero/header while product grid and footer remain app-rendered.
- AI Lab designed heroes now open in Studio with app-rendered headline overlay, subheadline overlay, and date badge off by default to prevent duplicate text on AI-designed hero artwork.
- Existing designed-image templates also keep overlays off by default; the editor can still manually enable headline/subheadline overlays later.

Verification So Far:

- `npx tsc --noEmit` passed.
- Requested AI Lab/components/billing suite passed: 13 files, 70 tests.
- Overlay-focused tests passed: 4 files, 29 tests.
- `npm run build` passed.
- Manual QA artifact run passed; refreshed screenshots show AI hero in Studio with zero app headline/subheadline/date overlays, grid/footer app-rendered separately, and palette applied.

## My Flyers Filters + Export Glitch Polish - 2026-06-14

What Was Done:

- Added My Flyers filter chips under the page subtitle: `All`, `Keep Editing`, `Saved`, and `Downloaded`, with counts.
- Implemented MVP filter rules without adding a new database system: Keep Editing shows non-downloaded work, Saved includes local/saved/recoverable flyers, and Downloaded uses status, download timestamps, export format, or export count.
- Added filtered empty states: `No unfinished flyers`, `No saved flyers yet`, and `No downloaded flyers yet`.
- Replaced the visible export-mode flash with a full-screen clean preparing overlay from the shared export helper.
- PNG, JPG, PDF, and WhatsApp share now show specific loading copy: `Preparing PNG...`, `Preparing JPG...`, `Preparing PDF...`, and `Preparing WhatsApp share...`.
- Fixed top export disclosure menus so WhatsApp/Print shortcuts actually open and continue using the shared export helpers.
- ExportPanel WhatsApp share now shows the same `Saved to My Flyers` success confirmation as top shortcuts.

Files Changed:

- `app/(app)/flyers/page.tsx`
- `app/(app)/flyers/page.test.tsx`
- `components/editor/TopEditorBar.tsx`
- `components/editor/TopEditorBar.test.tsx`
- `components/editor/panels/ExportPanel.tsx`
- `components/editor/panels/ExportPanel.test.tsx`
- `lib/canvas-export.ts`
- `lib/canvas-export.test.ts`
- `lib/flyer-db.ts`
- `docs/PROJECT_STATUS.md`
- `docs/PROGRESS.md`

Verified:

- `npx tsc --noEmit --pretty false` passed.
- `npm run test` passed: 69 files, 383 tests.
- `NEXT_PUBLIC_DEV_PREVIEW=1 npm run build` passed after stopping a separate dev-server launcher that was racing `.next`; final build wrote `.next/BUILD_ID`.
- `NEXT_PUBLIC_DEV_PREVIEW=1 npm run start -- -p 3001` ran successfully.
- Production-preview QA passed at `http://localhost:3001` with zero console errors in the final run.

Artifacts:

- `artifacts/my-flyers-filters-export-glitch-polish/my-flyers-all-filter.png`
- `artifacts/my-flyers-filters-export-glitch-polish/my-flyers-keep-editing-filter.png`
- `artifacts/my-flyers-filters-export-glitch-polish/my-flyers-downloaded-filter.png`
- `artifacts/my-flyers-filters-export-glitch-polish/export-loading-clean.png`
- `artifacts/my-flyers-filters-export-glitch-polish/export-success-no-tiny-preview.png`
- `artifacts/my-flyers-filters-export-glitch-polish/qa-results.json`

## New Session Read-First Rule

For every new Codex or Claude session, read these files before changing code or planning implementation:

- `docs/ALPHENTA_FLYER_STUDIO_SOURCE.md`
- `docs/CLAUDE_PROJECT_CONTEXT_ALPHENTA_FLYER_STUDIO.md`
- `docs/PROJECT_STATUS.md`
- `docs/PROGRESS.md`

Use `docs/PROJECT_STATUS.md` for the detailed completed-work ledger. Use this file as the short rolling handoff summary.

## AI Lab Premium Image Rule

- AI Lab premium image generation must produce only standalone 16:9 supermarket flyer hero/header images.
- It must not generate the full flyer.
- Product grid and footer are rendered separately by the app.

## Current State

- The editor, templates, grid, product controls, export, watermark, billing entitlement demo behavior, recent P0 template flow fixes, and `My Flyers` workspace/history flow have been implemented and verified in local production preview.
- Latest full verification passed on 2026-06-14:
  - `npx tsc --noEmit`
  - `npm run test` passed: 69 files, 383 tests.
  - `NEXT_PUBLIC_DEV_PREVIEW=1 npm run build`
  - Production preview QA at `http://localhost:3001`
- The production preview was left running on port `3001` after the My Flyers filters/export polish QA pass.

## Most Recent Completed Work

### My Flyers Workspace + Export History Flow

- Sidebar/module label changed from `Flyers` to `My Flyers`; route remains `/flyers`.
- `/flyers` now has a stable `My Flyers` page title, improved empty state, and flyer history cards.
- Edited but unexported local drafts appear as `Unfinished` / `Saved locally`.
- Exported flyers appear with a `Downloaded` badge and `Download again` action.
- Clicking a card, `Edit`, or `Download again` opens the exact `/studio/{flyerId}` editor route.
- Existing flyer storage was used first: existing `flyers` rows plus local editor draft state. No new flyer database system was added.
- Added only small nullable export metadata columns to the existing `flyers` table: `last_exported_at`, `last_downloaded_at`, `last_shared_at`, `last_printed_at`, and `last_export_format`.
- Export buttons now show `Preparing export...`, disable duplicate clicks while running, and toast `{FORMAT} downloaded. Saved to My Flyers.`
- WhatsApp share metadata records `Shared`; fallback downloads record `Downloaded`.

Verification:

- Focused My Flyers/export regression suite passed: 7 files, 41 tests.
- Final focused page/nav rerun passed: 2 files, 5 tests.
- `npx tsc --noEmit` passed.
- `npm run test` passed: 67 files, 348 tests.
- `npm run build` passed.
- Production preview QA passed all checks in `artifacts/my-flyers-export-history-flow/qa-results.json`.

Artifacts:

- `artifacts/my-flyers-export-history-flow/my-flyers-empty-state.png`
- `artifacts/my-flyers-export-history-flow/my-flyers-unfinished.png`
- `artifacts/my-flyers-export-history-flow/my-flyers-downloaded.png`
- `artifacts/my-flyers-export-history-flow/export-saving-to-my-flyers.png`
- `artifacts/my-flyers-export-history-flow/reopened-flyer-editor.png`
- `artifacts/my-flyers-export-history-flow/qa-results.json`

Remaining notes:

- Apply `supabase/migrations/20260614070536_add_flyer_export_metadata.sql` in production before expecting remote export timestamps to persist.
- `Download again` currently reopens the editor/export path; direct one-click re-download needs durable exported-file URL storage.

### Project Status + Progress Handoff Docs

- Created tracked `docs/PROGRESS.md` as the rolling handoff summary.
- Added a new-session read-first rule to `docs/PROJECT_STATUS.md`, `docs/PROGRESS.md`, and `docs/CLAUDE_PROJECT_CONTEXT_ALPHENTA_FLYER_STUDIO.md`.
- Updated `.gitignore` so private root `PROGRESS.md` files stay ignored while `docs/PROGRESS.md` is allowed.
- Future Codex and Claude sessions should read both project status and progress docs before code changes or implementation planning.

### Quick Grid Default + Preview UX Fix

- Normal new flyers now default to `Uniform Grid`.
- Saved valid quick/freeform layouts are preserved.
- Invalid saved layout IDs fall back to `Uniform Grid`.
- Quick Layout tiles now show clearer mini diagrams with 15 preview cells for 15-product flyers.
- Selected tile state uses a stronger red border/check.
- Helper subtitles were added for all 10 quick layouts.
- Grid panel now shows persistent `Applied: {Layout}` text.
- Mosaic selection persists after refresh.
- PNG/PDF export from the selected layout was verified.

Artifacts:

- `artifacts/quick-grid-default-preview-ux/uniform-grid-default-selected.png`
- `artifacts/quick-grid-default-preview-ux/quick-layout-tiles-clear-previews.png`
- `artifacts/quick-grid-default-preview-ux/applied-layout-label.png`
- `artifacts/quick-grid-default-preview-ux/mosaic-selected-after-refresh.png`
- `artifacts/quick-grid-default-preview-ux/export-selected-layout.png`
- `artifacts/quick-grid-default-preview-ux/downloaded-selected-layout.png`
- `artifacts/quick-grid-default-preview-ux/downloaded-selected-layout.pdf`
- `artifacts/quick-grid-default-preview-ux/qa-results.json`

### Template Visibility / Selection / Hero Blink P0

- `/templates` no longer wrongly collapses to only 8 local templates when Supabase has more published valid rows.
- Template cards trust valid-looking Supabase public image URLs instead of hiding all unverified Supabase-only thumbnails.
- Customer card image priority is `preview_image_url`, then `hero_image_url`, then local fallback, then placeholder/fallback.
- Editor hero source priority is Supabase `hero_image_url`, then Supabase `preview_image_url`, then local fallback, then generated fallback, then gradient only when no usable source exists.
- Selected template route/hydration now preserves the selected hero.
- Hero/logo flicker was fixed by avoiding repeated broken-source loops.

Artifacts:

- `artifacts/template-visibility-selection-hero-blink-fix/templates-visible-count.png`
- `artifacts/template-visibility-selection-hero-blink-fix/template-debug-counts.json`
- `artifacts/template-visibility-selection-hero-blink-fix/editor-daily-staples-correct-hero.png`
- `artifacts/template-visibility-selection-hero-blink-fix/editor-beauty-correct-hero.png`
- `artifacts/template-visibility-selection-hero-blink-fix/hero-no-blink-check.png`
- `artifacts/template-visibility-selection-hero-blink-fix/export-selected-template-hero.png`
- `artifacts/template-visibility-selection-hero-blink-fix/broken-template-image-urls.json`
- `artifacts/template-visibility-selection-hero-blink-fix/qa-results.json`

### Supabase Template Image URL Cleanup

- Broken public Supabase Storage image URLs on published template rows were fixed to valid objects or cleared when local fallback should take over.
- The broken URL SQL check was rerun after cleanup and returned 0 rows.

### Quick Grid Layout Coverage Fix

- All 10 quick layouts were packed so 15-product flyers fill the ProductGridZone.
- 10/12-product quick layouts prioritize filled balanced behavior.
- Old sparse saved quick layouts are repacked when the saved mode is `quick_layout`.

### Text/Date, Export, Watermark, Store, Price, Product, Hero, And Canvas Polish

- Date badge controls were consolidated and reset UX was added.
- ON/OFF toggles became readable red/green switches.
- Starter/Growth/Pro export entitlement demo behavior was verified.
- Product-grid-only watermark behavior was implemented and verified.
- Store setup, logo position controls, price position controls, product price inputs, product image overrides, product editor polish, hero crop/safe crop, canvas viewport density, and basket draft autosave were completed in earlier passes.

## Current Guardrails

- Do not touch Razorpay, UPI, billing backend, admin dashboard, AI Lab, product pricing, or unrelated UI unless the prompt explicitly asks.
- Do not let local 4:3 hero/template fallbacks override valid Supabase v2 images.
- Keep quick-grid work scoped to layout defaults, preview UI, panel UX, persistence, and export matching.
- Keep `html-to-image`, `jspdf`, heavy modals, and right-panel chunks lazy/dynamic where already established.
- Avoid broad refactors in the dirty worktree.

## Latest Update - P0 My Flyers Reopen / Products / Status / Top Export

- My Flyers still uses the existing `flyers` table; no separate history table or new DB system was introduced.
- Product persistence root cause was fixed: product library appends now create `ProductState` records, and save/export writes `product_states` plus `zones`/`grid_layout` to the real flyer row.
- Server flyer cards keep `/studio/{flyer.id}`. Slug routes remain only for template/local fallback flows.
- Server status is no longer masked by local Downloaded metadata. Local status remains a fallback/recovery source only.
- ExportPanel and TopEditorBar now pass the current flyer snapshot to `recordFlyerExportMetadata`.
- Top Preview uses `flyer-previewing` CSS and fit-page reset, avoiding the tiny flyer / huge blank export-layout bug.
- Added migration `20260614083117_add_flyer_export_count_type.sql` for optional `last_export_type` and `export_count`.
- Added dev diagnostics attributes to My Flyers cards: source, flyer id, template slug, product-state count, status, downloaded timestamp, updated timestamp, and local draft key.

Verification:

- `npx tsc --noEmit` passed.
- Focused P0 suite passed: `lib/flyer-db.test.ts`, `lib/editor-store.save.test.ts`, `TemplateCard.test.tsx`, `ProductLibraryModal.test.tsx`, `ExportPanel.test.tsx`, `TopEditorBar.test.tsx`, `app/editor-rebuild.test.tsx` (48 tests).
- Full suite passed earlier in the task before the final template timeout patch: 69 files / 362 tests. Full rerun after the final patch hit the 10-minute tool timeout; impacted focused suite passed afterward.
- `npm run build` passed after retry.

QA artifacts:

- `artifacts/my-flyers-reopen-products-status-top-export-fix/my-flyers-empty-state.png`
- `artifacts/my-flyers-reopen-products-status-top-export-fix/my-flyers-unfinished.png`
- `artifacts/my-flyers-reopen-products-status-top-export-fix/my-flyers-downloaded.png`
- `artifacts/my-flyers-reopen-products-status-top-export-fix/reopened-flyer-with-products.png`
- `artifacts/my-flyers-reopen-products-status-top-export-fix/preview-not-tiny.png`
- `artifacts/my-flyers-reopen-products-status-top-export-fix/qa-results.json`

Remaining risks:

- Production-preview QA was blocked locally by Next 14 on Node 24/Windows resolving generated chunks incorrectly during `next start`. Re-run on Node 20 LTS.
- Live Supabase SQL verification still needs to be run in an authenticated environment.
- Headless browser export click was blocked by local server instability; export metadata path is covered by automated tests.

## Remaining Risks

- Many QA screenshots were captured in headless Chromium; final demo should still get one visible-browser human pass.
- Native Web Share with files cannot be fully exercised in headless Chromium.
- Very small quick-grid product counts use simplified balanced previews instead of every layout's full personality.
- There are many unrelated dirty worktree changes and generated artifacts; avoid reverting or cleaning files outside the active task.

## Next Recommended Task

- Run one final visible-browser MVP pass across Templates, Grid, Products, Text/Date, Store, and Export with a real saved basket before shipping/demo sign-off.

## Latest Update - Playwright + Supabase E2E Harness

- Added Playwright E2E harness under `tests/e2e/` with Supabase DB assertions and Chromium-only project config.
- Updated `playwright.config.ts` to load `.env.test`, use `NEXT_PUBLIC_APP_URL` with default `http://localhost:3010`, start the dev server through `npm run dev -- -p {port}`, reuse existing servers, and retain screenshots/video/trace on failure.
- Added required scripts:
  - `npm run test:e2e`
  - `npm run test:e2e:headed`
  - `npm run test:e2e:ui`
  - `npm run test:e2e:debug`
  - `npm run test:e2e:report`
- Added `tests/helpers/supabase-test-client.ts`:
  - Loads `.env.test`.
  - Creates service-role admin client.
  - Refuses to run without `SUPABASE_SERVICE_ROLE_KEY`.
  - Refuses to run without `E2E_DATABASE_SAFETY_ACK=test-only`.
  - Refuses explicit production-looking Supabase URLs.
  - Provides table reads, prefix reads, storage URL checks, auth user creation, inventory seeding, usage log reads, and E2E prefix cleanup.
- Added `tests/helpers/test-data.ts` with `E2E_ALPHENTA_${Date.now()}` data generation for unique emails, stores, products, baskets, and flyers.
- Added `.env.test.example` and ignored `.env.test`, Playwright auth/session state, reports, traces, and generated test artifacts.
- Added stable selectors for auth, nav, store save/fields, basket fields/prices/save, AI Lab generate/use-image, top editor save/export aliases, and basket creation links.

E2E flows covered:

- Auth/login with confirmed test user and `stores.owner_id` DB assertion.
- Store setup UI with Supabase `stores` row assertions.
- Inventory backend product creation through authenticated inventory API with `products` row assertions.
- Basket creation UI with `baskets` and `basket_items` assertions.
- Basket price reuse source check, with current manual-typed-row UI gap annotated.
- AI Lab hero generation with mocked provider by default, request body basket/category assertion, and real-provider usage-log smoke gated by `E2E_REAL_AI=true`.
- Flyer creation from template plus basket auto-load into Studio, then save with `flyers.product_states` assertion.
- PNG/PDF export download path with flyer export metadata assertion and annotations for missing persisted storage URLs/usage logs.
- Billing demo plan UI plus backend `/api/credits/use` credit increment assertion.
- RLS/security check using anon-authenticated user B against user A product/flyer rows.
- Main module navigation smoke across AI Lab, Templates, Baskets, Inventory, Library, Flyers, Store, Billing.
- Prompt-builder regression for DAILY_STAPLES category/language lock.

Commands:

- Headed Chrome: `npm run test:e2e:headed`
- UI mode: `npm run test:e2e:ui`
- Debug mode: `npm run test:e2e:debug`
- Report: `npm run test:e2e:report`
- Real AI smoke: set `E2E_REAL_AI=true` in `.env.test`, then run `npm run test:e2e -- --project=chromium --grep "real AI"`

Mocked vs real:

- Normal E2E uses a mocked AI provider route for AI Lab image generation so tests do not spend provider credits.
- Supabase auth, route handlers, DB rows, RLS, baskets, flyers, store updates, credits, and exports are real against the configured test Supabase project.
- Real AI provider smoke is opt-in only with `E2E_REAL_AI=true`.

Verification:

- `npm run test -- tests/helpers` passed: 2 files / 6 tests.
- `npx tsc --noEmit` passed.
- `npm run test` passed: 82 files / 542 tests.
- `npx playwright install chromium` completed successfully.
- `npm run test:e2e -- --project=chromium` refused to run because `.env.test` is missing, with the expected safety error: `E2E tests require a test Supabase project. Refusing to run on production.`
- `npm run build` passed.

Remaining untested or partially asserted flows:

- A real `.env.test` local/test Supabase project is still needed to execute the full E2E suite.
- Inventory manual product creation UI is not fully backend-backed yet; current E2E verifies the authenticated backend import path and DB row.
- Export does not currently persist `png_url`/`pdf_url` storage URLs or `usage_log` download rows; E2E annotates these gaps while asserting flyer export metadata.
- Basket price reuse is currently strongest for catalog/library picked products, not manually typed custom rows.

## Latest Update - Template/Image Cache Hierarchy And Search Latency Audit

- Audited homepage template loading, image-bank library rendering, product lookup search, basket autocomplete search, static asset headers, and Supabase/Postgres query paths.
- Fixed the biggest template-load issue: `lib/supabase-templates.ts` no longer performs browser-side Supabase `select("*")` reads for public templates. It now uses `/api/templates/public`, localStorage freshness metadata, stale fallback, and explicit invalidation.
- Added `/api/templates/public` with Redis cache-aside (`templates:public:v1`, 3600s TTL) and edge-friendly `Cache-Control: public, max-age=300, stale-while-revalidate=60`.
- Added Redis REST cache helpers with graceful fallback: `getJsonCache`, `setJsonCache`, `delJsonCache`, `delJsonCacheByPattern`, and `cacheAsideJson`. Supports `REDIS_REST_URL` / `UPSTASH_REDIS_REST_URL` / HTTP(S) `REDIS_URL` plus `REDIS_TOKEN` / `UPSTASH_REDIS_REST_TOKEN` / `KV_REST_API_TOKEN`.
- Cached `/api/image-bank/library` per authenticated user (`image-library:user:{userId}:v1`, 3600s TTL) while preserving private `no-store` response headers. Basket create/update/delete/item routes invalidate the affected user's key.
- Added namespace invalidation for global image-bank mutations. `scripts/seed-image-bank.ts` now stores a derived WebP render thumbnail URL and purges `image-library:user:*:v1` after bulk upserts.
- Template admin palette saves now call `invalidateTemplateCaches()` after a successful `templates.style_json` update.
- Added thumbnail hardening: `image-bank/search` and `image-bank/library` synthesize Supabase rendered WebP thumbnail URLs when rows only have original public `image_bank` storage URLs, avoiding full-size originals in product grids.
- Search lifecycle fixes: basket autocomplete now uses a strict 300ms debounce and request-sequence guards; Product Lookup search/library effects now guard stale/aborted responses so older requests cannot overwrite newer UI state; Library page search debounce is 300ms.
- Static template assets now use immutable browser/CDN headers for `/templates/hero/:path*` and `/templates/previews/:path*`; `publicStaticAssetHeaders()` returns `public, max-age=31536000, immutable`.
- Added migration `supabase/migrations/20260627010000_cache_hierarchy_search_indexes.sql` with template directory indexes, image-bank FTS/filter indexes, `my_library_images` store/update index, and Postgres `pg_notify('cache_invalidation', ...)` triggers for `templates`, `image_bank`, and `my_library_images`.

Files added:

- `app/api/templates/public/route.ts`
- `app/api/templates/public/route.test.ts`
- `lib/server/redis-cache.ts`
- `lib/server/redis-cache.test.ts`
- `lib/server/cache-keys.ts`
- `lib/server/cache-invalidation.ts`
- `lib/server/cache-invalidation.test.ts`
- `lib/image-bank-thumbnails.ts`
- `lib/image-bank-thumbnails.test.ts`
- `supabase/migrations/20260627010000_cache_hierarchy_search_indexes.sql`
- `docs/superpowers/plans/2026-06-27-cache-hierarchy.md`

Files modified:

- `lib/supabase-templates.ts`, `lib/supabase-templates.test.ts`
- `app/api/image-bank/library/route.ts`, `app/api/image-bank/library/route.test.ts`
- `app/api/image-bank/search/route.ts`, `app/api/image-bank/search/route.test.ts`
- `app/api/templates/palette-from-hero/route.ts`, `app/api/templates/palette-from-hero/route.test.ts`
- `app/api/baskets/route.ts`, `app/api/baskets/[id]/route.ts`, `app/api/baskets/[id]/items/route.ts`
- `components/product-lookup/ProductLookupDialog.tsx`
- `components/baskets/ProductNameAutocomplete.tsx`, `components/baskets/ProductNameAutocomplete.test.tsx`
- `app/(app)/library/page.tsx`, `app/(app)/library/page.test.tsx`
- `next.config.mjs`, `lib/server/cache-control.ts`, `lib/server/cache-control.test.ts`, `tests/static-cache-config.test.ts`
- `lib/product-catalog-migration.test.ts`
- `scripts/seed-image-bank.ts`

Verification:

- `npm test -- lib/server/redis-cache.test.ts lib/server/cache-invalidation.test.ts app/api/templates/palette-from-hero/route.test.ts app/api/templates/public/route.test.ts app/api/image-bank/search/route.test.ts app/api/image-bank/library/route.test.ts` passed: 6 files / 26 tests.
- `npm test -- app/api/templates/public/route.test.ts app/api/image-bank/library/route.test.ts lib/server/cache-invalidation.test.ts lib/server/redis-cache.test.ts app/api/templates/palette-from-hero/route.test.ts` passed: 5 files / 21 tests.
- `npm test` passed: 138 files / 952 tests.
- `npm run build` passed. Build still prints the pre-existing Tailwind warning for ambiguous `duration-[10s]` and the existing Edge runtime static-generation warning.

Manual next steps:

- Configure Redis in deployment with `REDIS_REST_URL` or `UPSTASH_REDIS_REST_URL` (or HTTP(S) `REDIS_URL`) and `REDIS_TOKEN` / `UPSTASH_REDIS_REST_TOKEN` / `KV_REST_API_TOKEN`.
- Apply `supabase/migrations/20260627010000_cache_hierarchy_search_indexes.sql` to the Supabase database.
- If templates or `image_bank` are modified directly outside the app/scripts, run an external listener/worker for the `cache_invalidation` Postgres notification channel or manually purge the corresponding Redis keys.

## Latest Update - Logo And Template Browser UI Polish

- Rebuilt the Flyer Studio mark and wordmark PNGs with transparent backgrounds and red folded-corner accents, then refreshed the app icon assets from the same mark.
- Removed the black Flyer Studio logo pill from the editor topbar. The editor now shows text-only `Flyer Studio` beside the back button while the left app rail keeps the mark.
- Tightened the templates page chrome so more templates are visible above the fold: smaller app header, denser page padding, compact tabs, in-row search, no AI Lab promo banner, smaller Shelf Tags `Soon` label, tighter template cards, and a wider desktop card grid.
- Updated grid editing controls to use green active/inactive styling with a tool icon in the right panel and floating quick palette.
- Updated brand/template tests to assert the text-only editor brand and the removed AI Lab promo.

Files modified:

- `public/logos/flyer-studio-mark-outline.png`
- `public/logos/flyer-studio-logo-transparent.png`
- `public/logos/flyer-studio-logo.png`
- `app/icon.png`, `app/apple-icon.png`
- `components/brand/FlyerStudioLogo.tsx`
- `components/editor/TopEditorBar.tsx`
- `components/editor/panels/UniversalCanvasControls.tsx`
- `components/editor/QuickPaletteBar.tsx`
- `components/app/AppNav.tsx`
- `app/(app)/templates/page.tsx`
- `components/templates-browser/TemplatesBrowser.tsx`
- `components/templates-browser/TabsHeader.tsx`
- `components/templates-browser/TemplateCard.tsx`
- `app/brand-images.test.ts`
- `components/templates-browser/TemplatesBrowser.test.tsx`

Verification:

- `npx tsc --noEmit` passed.
- `npm test -- components/templates-browser/TemplatesBrowser.test.tsx components/editor/RightPanel.test.tsx components/editor/TopEditorBar.test.tsx components/editor/LeftSidebar.test.tsx components/app/AppNav.test.tsx app/brand-images.test.ts` passed: 6 files / 31 tests.
- `npm run build` passed. Build still prints the existing Tailwind `duration-[10s]` ambiguity warning and Edge runtime static-generation warning.
- Browser QA passed on `http://localhost:3012/templates` and `http://localhost:3012/studio/weekend-big-deals`: no AI promo, compact template grid, no editor black logo pill, and green grid-edit active state.

## Latest Update - Export Hero Image Reliability Fix

- Fixed PNG/PDF export reliability for hero images that are still network URLs when `html-to-image` captures the flyer.
- Marked the editor hero image with `data-export-inline="true"` and added an export pre-capture step that converts marked images to data URLs, then restores the original DOM source after capture.
- Added `/api/export/image-proxy` so public remote hero images can be fetched same-origin during export without browser CORS turning them into transparent placeholders. The proxy is restricted to known public Supabase storage/image hosts and rejects private/signed/non-image URLs.
- Verified the reported route `http://localhost:3012/studio/the-essential-pick-every-day` exports with the hero visible. The downloaded PNG at `C:\Users\LENOVO\AppData\Local\Temp\shelfsnap-export-hero-fixed.png` has a nonblank hero region.

Files modified/created:

- `components/editor/canvas/HeroZone.tsx`
- `lib/canvas-export.ts`
- `lib/canvas-export.test.ts`
- `app/api/export/image-proxy/route.ts`
- `app/api/export/image-proxy/route.test.ts`

Verification:

- `npx tsc --noEmit` passed.
- `npm test -- lib/canvas-export.test.ts app/api/export/image-proxy/route.test.ts components/editor/canvas/HeroZone.test.tsx` passed: 3 files / 42 tests.
- `npm run build` passed. Build still prints the existing Tailwind `duration-[10s]` ambiguity warning and Edge runtime static-generation warning.
- Playwright export QA passed: opened the studio flyer, exported PNG through the WhatsApp PNG flow, saved the download, and checked the top 40% hero area. Near-white pixel ratio was `0.0075`, confirming the hero area is not blank.

## Latest Update - Admin Control Plan Table

- Added a Supabase migration for a protected `admin_control` table labeled as ADMIN CONTROL.
- The table mirrors customer/store billing controls from `stores`: active plan, expiry, mobile number, account status, credits, AI pass, and manual payment notes.
- Added privileged triggers so admin edits in `admin_control` sync plan/status/contact/credit changes back to `stores`, while ordinary authenticated users still cannot self-upgrade protected billing columns.
- Added a migration guard test for the admin table, RLS hardening, service-role grant, and sync triggers.

Files modified/created:

- `supabase/migrations/20260702114114_admin_control.sql`
- `lib/admin-control-migration.test.ts`
- `docs/PROGRESS.md`

Verification:

- `npm test -- --run lib/admin-control-migration.test.ts` passed: 1 file / 1 test.
- Production Supabase apply is pending because this local CLI is not linked to the live project ref and Chrome dashboard automation timed out while opening SQL Editor.
