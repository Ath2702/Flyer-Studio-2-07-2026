# Codex Prompt 2 — Tablet & mobile UX fixes (touch events, color picker, palette pipeline on touch devices)

Paste this entire file as the Codex task. Self-contained. **Launch is in 2 days; primary tablet users will hit these on day 1.**

---

## Project context (read first — non-negotiable)

- Stack: Next.js **14.2.35** (PINNED — never bump). React 18. Tailwind. Zustand. Supabase. Vercel deploy.
- **Forbidden dependencies**: `motion`, `framer-motion`, `locomotive-scroll`, `lenis`, `node-vibrant`. Use CSS/Tailwind transitions only.
- Branch: `safe/editor-polish-plus-bg-removal` (== `main`).
- Test devices the user has tried: **iPad / Android tablet** (touch input) and **desktop Chrome** (mouse). All bugs below reproduce on touch devices but work on desktop.
- Color picker: today's stack uses `react-colorful`'s `HexColorPicker` in a popover (recent change, 2026-06-29). The native `<input type=color>` was replaced because Chrome's native eyedropper magnifier was too large.

---

## Bug 1 — Individual product size (image scale / card size) reverts to default on tablet

**Symptom (user-reported):**
On a tablet, when a user opens a product card → taps the pencil to open Edit Product → drags the "Image Scale" or "Product card size" slider → closes the modal. **The slider value reverts to the default**, not the value they set. On desktop the same flow works.

**Suspected files:**
- `components/editor/product/EditProductModal.tsx` — modal owns the draft state
- `components/editor/controls/LabeledSlider.tsx` — slider component
- `components/ui/slider.tsx` — base ShadCN slider (uses Radix UI under the hood)
- `lib/normalize-product-state.ts` — normalises product overrides

**Likely cause:** Radix Slider uses pointer events; if a touch event reaches the slider but the next state update fires AFTER the modal's `onOpenChange(false)` closes the dialog, the commit is lost. Or: the slider's `onValueChange` fires for live preview only and an `onValueCommit` is needed for persistence — on touch, `onValueCommit` doesn't fire because the touch ends *outside* the slider element on a fast drag.

**Required fixes:**

1. **Audit `LabeledSlider.tsx`** for the commit pathway. There should be:
   - `onValueChange` → updates LOCAL draft + live preview to canvas
   - `onValueCommit` → updates the editor store (undo-history tick)
   The bug suggests the modal's "Save Changes" button is reading a *local* draft that's stale because the commit didn't flow through.

2. **Add explicit pointer-up handlers** to LabeledSlider so the final value is committed on `pointerup` AND `pointercancel` AND `touchend`. Radix Slider exposes `onValueCommit` — wire it AND a fallback `useEffect` that commits the latest value if the slider unmounts mid-drag.

3. **Modal close behaviour:** the user closes the dialog with the X button or "Save Changes". On "Save Changes", explicitly flush the draft. On X / outside-click, prompt "Discard changes?" — currently it probably silently discards.

4. **Add Playwright test** (touch-emulated):
   ```ts
   test("[mobile] image scale persists after edit", async ({ page, browserName }) => {
     await page.setViewportSize({ width: 768, height: 1024 })
     await page.goto("/studio/grocery-weekend-sale-bonanza")
     await page.locator("[data-testid=product-card-0]").tap()
     await page.locator("[data-testid=product-action-edit]").tap()
     const slider = page.locator('[data-label="Image Scale"] [role="slider"]')
     await slider.focus()
     await page.keyboard.press("ArrowRight"); await page.keyboard.press("ArrowRight"); await page.keyboard.press("ArrowRight")  // bump scale
     await page.getByRole("button", { name: "Save Changes" }).tap()
     // reopen — should show bumped value, not 100%
     await page.locator("[data-testid=product-card-0]").tap()
     await page.locator("[data-testid=product-action-edit]").tap()
     const sliderValue = await page.locator('[data-label="Image Scale"]').textContent()
     expect(sliderValue).not.toContain("100%")
   })
   ```

**Acceptance:**
- On a tablet, change Image Scale → save → reopen → value persists.
- Same for "Product card size", "Price badge size", "MRP badge size", "Offer badge size", and any other LabeledSlider inside EditProductModal.
- Desktop behaviour unchanged.

---

## Bug 2 — Quick grid + footer color picker has no visible picker on tablet

**Symptom:** On tablet, tapping the grid/footer color swatch in QuickPaletteBar (the floating control near the canvas) does NOT show a color picker. On desktop the popover opens correctly with `react-colorful`'s HexColorPicker.

**Files:**
- `components/editor/QuickPaletteBar.tsx` — has color swatches that open popovers
- `components/editor/controls/ColorField.tsx` — wraps `<HexColorPicker>` in a popover (changed 2026-06-29)
- `components/ui/popover.tsx` — Radix Popover wrapper

**Likely causes:**

A. **Popover trigger event** — Radix Popover triggers on click. On touch devices the click might be eaten by a parent's `onPointerDown` handler (e.g., canvas drag layer). The QuickPaletteBar is overlaid on the canvas; the canvas has pointer handlers. **Solution:** the swatch button should `stopPropagation` on pointerdown/touchstart so the canvas drag handler doesn't swallow the tap.

B. **react-colorful saturation area is 200×200px** which is fine on tablet, but if it's inside a popover that's clipped by `overflow:hidden` of the canvas viewport, only part of the picker is visible. **Solution:** make sure the popover portals to `document.body` (Radix default; verify), and check `z-index` is above any canvas overlay.

C. **`pointer-events` style on the popover trigger** — if the swatch is inside an element with `pointer-events: none` (which our editor uses for non-interactive overlays), tap is consumed by the wrong target. Inspect the trigger's effective `pointer-events` in DevTools touch-emulation.

**Required fixes:**

1. In `ColorField.tsx`, ensure the popover trigger button has:
   ```tsx
   onPointerDown={(e) => e.stopPropagation()}
   onClick={(e) => e.stopPropagation()}
   ```
2. Verify `<PopoverContent>` uses `sideOffset={8}` and `collisionPadding={16}` so on small viewports the picker stays on-screen.
3. Add `data-touch="true"` attribute and a CSS rule in `globals.css`:
   ```css
   @media (hover: none) {
     [data-testid="color-swatch"] { min-width: 44px; min-height: 44px; }  /* Apple HIG min tap size */
   }
   ```
4. Add Playwright touch test:
   ```ts
   test("[mobile] grid color picker opens on tap", async ({ page }) => {
     await page.setViewportSize({ width: 820, height: 1180 })  // iPad
     await page.goto("/studio/grocery-weekend-sale-bonanza")
     await page.locator('[data-testid="quick-grid-color-toggle"]').tap()
     // HexColorPicker rendered (saturation area)
     await expect(page.locator(".react-colorful")).toBeVisible({ timeout: 3000 })
   })
   ```

**Acceptance:**
- Tapping the grid swatch on iPad opens the picker, fully visible, no clipping.
- Same for footer color swatch.
- Same for the "Footer background color" field inside the Colors panel.
- Drag inside the picker actually changes the color (no event swallowing).

---

## Bug 3 — Color palette pipeline not generating grid color on tablet

**Symptom (5th screenshot from user):** On tablet, the grid area is uncolored (just shows white) even though the hero has a strong palette. The color resolver pipeline isn't firing OR isn't reaching the rendering layer on touch devices.

**Files:**
- `components/editor/HeroPaletteAutoSync.tsx` — orchestrates the auto-palette pull
- `lib/palette/hero-pixels.ts` — reads hero pixels via canvas. Likely culprit on iOS Safari due to CORS.
- `lib/palette/extract.ts` — extraction math
- `lib/flyer/palette-resolver.ts` — derives surface colors

**Likely cause:** `readHeroPixels()` uses an HTMLImageElement + canvas.getImageData(). On iOS Safari, if the image is from a different origin without `crossorigin="anonymous"` AND the server doesn't return proper CORS headers, the canvas becomes **tainted** and `getImageData()` throws SecurityError. This is silently swallowed by HeroPaletteAutoSync's `try { } catch { /* silent */ }` block → no palette is generated → grid stays at template default (which can be white).

Also: iOS Safari has stricter limits on canvas size & operations during page load.

**Required fixes:**

1. **Add an explicit error path** in `HeroPaletteAutoSync` — when extraction fails, log to Sentry with breadcrumb `palette_extraction_failed` so we can see HOW OFTEN this happens in production. Don't be silent.

2. **Verify CORS** on Supabase storage:
   - Supabase storage URLs DO return `Access-Control-Allow-Origin: *` by default; verify with `curl -I` on a `header-images/*.png` URL in production.
   - The `<img>` tag used in `readHeroPixels` MUST set `crossorigin="anonymous"` BEFORE setting `src`. Verify in `lib/palette/hero-pixels.ts`.

3. **Server-side fallback**: when client extraction fails (tainted canvas / no support), POST the hero URL to `/api/templates/palette-from-hero` and let the server fetch the image, extract via `sharp`, return the palette. The endpoint already exists per `components/editor/HeroPaletteAutoSync.tsx:63`. The flow currently goes client-extract → server-API; consider going server-first on touch devices (`navigator.maxTouchPoints > 0`) for reliability.

4. **Persist the extracted palette** to the flyer's `style_json.palette_custom` so it survives refresh. Currently `HeroPaletteAutoSync` only runs on FRESH flyer open; if the flyer has a saved (possibly stale) palette wrapper, it skips. Fix the `shouldRegenerateHeroPalette` guard to also re-run when the saved palette's confidence_score is < 0.5 OR when its hero_image_url hash doesn't match the current hero.

5. **Add a manual "Refresh palette from hero" button** in the Colors panel. One tap to re-run extraction. This is the user's escape hatch when auto-sync fails.

**Acceptance:**
- On iPad, open Clean Today template → grid is purple/violet tinted (matches hero) within 2 sec of canvas appearing.
- If extraction fails, Sentry shows a breadcrumb explaining why, AND the manual refresh button works.
- Re-running extraction on a flyer with a stale palette updates the colors.

---

## Bug 4 — General touch-event hygiene across the editor

While in this file, do a quick sweep for touch-event issues elsewhere:

- **Position controls** (`components/editor/controls/PricePositionControl.tsx`, `BadgePositionControl.tsx`, `LogoPositionControl.tsx`, `ProductPositionControl.tsx`) — these likely have draggable handles. Verify pointer events (NOT just mouse events) work on touch.
- **Canvas product drag** (`components/editor/canvas/ProductGridZone.tsx`) — drag-to-reorder. Verify on tablet.
- **Modal close on outside tap** — `ProductLookupDialog`, `EditProductModal`, etc. Tapping outside should close (or warn).
- **Long-press behaviour** — should NOT trigger native context menu over the canvas. Add `oncontextmenu="return false"` to canvas container (or React's `onContextMenu={(e) => e.preventDefault()}`).

---

## How to test touch interactions

1. **Chrome DevTools touch emulation**: F12 → Toggle device toolbar (Ctrl+Shift+M) → pick "iPad Air" or similar → reload. Most touch bugs reproduce here, BUT this emulates pointer events as mouse — won't catch true iOS Safari behavior.

2. **Real device testing**: Vercel preview URL on an actual iPad / Android tablet. **This is the only way to find iOS Safari-specific bugs** (canvas tainting, scroll bounce, momentum scroll interference).

3. **Playwright with device emulation**:
   ```ts
   import { devices } from "@playwright/test"
   test.use({ ...devices["iPad (gen 7)"] })
   ```
   Run `npx playwright test e2e/touch-flows.spec.ts --project=mobile`.

---

## Performance suggestion — make studio open under 1.5s on tablet

(Same as Prompt 1 Bug 3, repeated here because tablet network/CPU is slower.)

- **Code-split** `EditProductModal`, `ProductLookupDialog`, `ChooseFromBasketsButton` content with `dynamic(... { ssr: false, loading: () => <Skeleton/> })`. On tablet a 200KB initial editor bundle vs 800KB makes a 2-3s perceived difference.
- **Preconnect to Supabase** in `app/layout.tsx`: `<link rel="preconnect" href="https://ktlosjkidtwypppohiuf.supabase.co" crossOrigin="anonymous" />`.
- **Lower image quality on touch devices**: detect `navigator.connection?.effectiveType === "3g" || navigator.maxTouchPoints > 0` and bump Next/Image `quality` from 68 to 55 — saves 25% bytes for tablet users who can't tell the difference at typical viewing distance.

---

## Constraints

- Same as Prompt 1: pinned Next 14.2.35, no banned animation libs, log to PROGRESS.md.
- **All touch fixes MUST also work on desktop** (no regressions).
- **iOS Safari is the hardest target** — Chrome on Android is usually fine if iOS is fine.

## Verification commands

```bash
cd shelfsnap
npx tsc --noEmit
npx vitest run                                              # baseline 1025/1027
# Run mobile-specific e2e tests (create them as part of this prompt):
NEXT_PUBLIC_DEV_PREVIEW=1 npm run dev &
npx playwright test e2e/touch-flows.spec.ts --project=mobile
```

Then physically test on:
- An actual iPad (or iOS simulator via Xcode if available)
- An actual Android tablet (Chrome)
- Desktop Chrome (regression)

## Commit message

```
Touch/tablet UX fixes: slider commit, color picker tap, palette CORS fallback

- LabeledSlider now commits on pointerup/touchend/onValueCommit so tablet
  drags persist into the editor store
- ColorField swatch stops touch event propagation so canvas drag handlers
  don't swallow taps; 44px min tap target on hover:none media
- HeroPaletteAutoSync: log extraction failures to Sentry instead of silent
  swallow; fall back to server /api/templates/palette-from-hero when client
  extraction throws SecurityError on tainted canvas (iOS Safari)
- Add manual "Refresh palette from hero" button in Colors panel
- Playwright mobile-emulated tests for the above
- Preconnect to Supabase host in root layout

Verified on iPad real device + Chrome touch emulation + desktop.
```
