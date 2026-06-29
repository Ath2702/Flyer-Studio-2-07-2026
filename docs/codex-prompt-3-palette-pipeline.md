# Codex Prompt 3 — Color palette pipeline (grid + footer derivation from hero)

Paste this entire file as the Codex task. Self-contained. **This is the #1 visual-quality bug. Many templates ship with wrong-color grids/footers and users have to fix them by hand.**

---

## Project context (read first)

- Stack: Next.js **14.2.35** (PINNED). React 18. Tailwind. Zustand for editor state. Supabase backend.
- **Forbidden dependencies**: `motion`, `framer-motion`, `locomotive-scroll`, `lenis`, `node-vibrant`. Use pure JS canvas pixel math for color extraction.
- Branch: `safe/editor-polish-plus-bg-removal` (== `main`).
- Always update `shelfsnap/PROGRESS.md` (newest-first) at end of session.
- The palette pipeline already exists. It's **half-working**. Your job is to make it work consistently on every template, every device.

---

## What the user is actually seeing

Open `/studio/cleaning-monsoon-home-care-essentials` ("Clean Today, Confidence Every Day"). Hero is purple/violet with green/pink product imagery.

**Expected:**
- Grid background: hero-derived dark purple (visually anchors the products to the hero)
- Footer background: a contrasting accent from the hero (e.g. the gold/yellow text color in "EVERY DAY!")
- Footer text: high-contrast (white on dark purple footer, OR dark on yellow footer)

**Actual (today):**
- Grid background: white / unstyled (the resolver returns a color, but the rendering doesn't read it, OR it reads it from a stale state)
- Footer background: orange/coral (a family-default that has nothing to do with the hero)
- Footer text: white default — sometimes invisible against the orange

This breaks on multiple templates, not just this one. On tablet (iOS Safari) the grid is even more often unstyled because the canvas extraction step taints and throws silently.

---

## The pipeline today (read these files in order)

1. **`lib/palette/extract.ts`** — pure RGBA-pixel extractor. Given an array of pixel buffers (from a downsampled hero canvas), returns dominant + secondary + accent colors with confidence scores.

2. **`lib/palette/hero-pixels.ts`** — reads pixels off an `<img>` via `<canvas>` `getImageData`. **Known iOS Safari problem**: if the image is cross-origin and the `<img>` element wasn't created with `crossorigin="anonymous"` BEFORE `src` is set, the canvas is tainted and `getImageData()` throws `SecurityError`.

3. **`lib/palette/apply-to-zones.ts:18-76`** — `applyPaletteToZones(zones, palette, options)`. Writes a `TemplateStyle` palette into a `FlyerZones` object. Sets `productAreaBackground`, `footer.backgroundColor`, `footer.textColor`, etc.
   - When `syncProductAreaBackground === true`: also sets `productAreaBackgroundOverride: true` AND `footerBackgroundOverride: true`. **This is a bug** — the override flag was designed to mean "user manually picked this", but here it's used to mean "we auto-applied this and want it sticky against template defaults". The resolver downstream treats both the same → manual color picks and auto-applied colors are indistinguishable. When the hero changes, the resolver thinks the user manually picked the old color and doesn't re-derive.

4. **`lib/flyer/palette-resolver.ts`** — `resolveFlyerSurfacePalette(zones)`. Source of truth for ALL surface colors at render time. Reads:
   - `zones.style_json.palette_custom` (hero-extracted)
   - `zones.productGrid.productAreaBackground` + `productAreaBackgroundOverride` flag
   - `zones.footer.backgroundColor` + `footerBackgroundOverride` flag
   - `zones.footer.textColor` + `footerTextColorOverride` flag (added 2026-06-29)
   - `zones.footer.accentColor` + `footerAccentColorOverride` flag (added 2026-06-29)
   - Falls back to family palette by classifying the template (red-sale, cleaning, dairy, masala, etc.)

5. **`components/editor/HeroPaletteAutoSync.tsx`** — runs on flyer open. If `shouldRegenerateHeroPalette(zones)` returns true, calls `readHeroPixels(heroSrc)` → POSTs to `/api/templates/palette-from-hero` → updates zones via `applyPaletteToZones(zones, wrapper.palette, { syncProductAreaBackground: true })`. **Silently swallows all errors** (CORS tainted canvas, network failures, etc.).

6. **`components/editor/canvas/ProductGridZone.tsx`** & **`components/editor/canvas/FooterZone.tsx`** — render the canvas. Read either the resolver's output OR fall back to raw zones fields.

---

## What's broken (5 concrete defects)

### Defect A — Auto-applied colors disguised as manual overrides

`applyPaletteToZones` sets `*Override: true` for auto-derived colors. So when the hero changes, the resolver thinks the old derived color was manually chosen and refuses to re-derive. **Result:** users see a stale palette that doesn't match the new hero.

**Fix:**
- Add a SEPARATE flag set: `productAreaBackgroundManualOverride?: boolean` and `footerBackgroundManualOverride?: boolean`. Default false.
- These flags are set to `true` **ONLY** in user-picker code paths:
  - `components/editor/panels/ColorEditor.tsx` — when user picks a color via the ColorField
  - `components/editor/QuickPaletteBar.tsx` — when user picks via the quick swatch
  - The Footer manual color picker
- `applyPaletteToZones` keeps writing the existing `*Override: true` (so template-vs-hero comparison still works), BUT does NOT touch the new Manual flags.
- The resolver's behavior changes:
  - When `*ManualOverride === true`: trust the stored color verbatim, no contrast adjustment
  - When `*Override === true` but `*ManualOverride !== true`: treat as auto-applied — re-derive freshly from current hero on every resolution
  - When neither flag is set: use family fallback / template defaults
- Migration safety: existing flyers in production have `*Override` set without `*ManualOverride`. After deploy, they'll be treated as auto-applied → re-derived on next open. **This is the desired behavior** (users get the corrected colors automatically). Add a backfill SQL if needed:
  ```sql
  -- One-off: mark any pre-existing user color picks. We can't know for sure
  -- which were manual, so leave Manual=false and let users re-pick if needed.
  -- (Most users haven't customized colors yet, so this is fine.)
  ```

### Defect B — Resolver doesn't pull strongly enough from `palette_custom`

When `style_json.palette_custom` exists (hero was extracted), the resolver should HEAVILY prefer those colors over family fallbacks. Today it merges them but in some paths the family fallback wins.

**Fix:** Audit `resolveFlyerSurfacePalette` priority chain:

```
Priority for each surface color:
1. zones.<surface>.*ManualOverride === true → zones.<surface>.color  [USER PICKED]
2. style_json.palette_custom.<surface> exists → use that             [HERO-DERIVED]
3. template's defaultZones.<surface>.color (not the family default)  [DESIGNER PICKED]
4. family palette fallback                                            [GENERIC]
5. DEFAULT_RETAIL_PALETTE                                             [LAST RESORT]
```

Document this priority at the top of `resolveFlyerSurfacePalette` as a comment. Add tests that verify each priority level wins over the lower ones.

### Defect C — Grid background not derived strongly from hero

The user opens Clean Today (purple hero). Grid renders as white (template default). Expected: dark purple matching hero. Today `resolveFlyerSurfacePalette` returns `gridBackground: <some color>` but the canvas renders white because:

1. The render path falls back to `zones.productGrid.productAreaBackground` when the resolver's value matches `DEFAULT_RETAIL_PALETTE.grid_bg`. So if the resolver returns the family fallback (which equals the default), the canvas thinks "no override" and shows white.

**Fix:**
- The resolver should NEVER return the default if a hero-derived value exists.
- Strengthen `deriveGridBackground()` in `palette-resolver.ts`: when `palette_custom.heroDominant` exists, the grid background should be `darken(heroDominant, 0.45)` or `mix(heroDominant, "#0F0F0F", 0.5)`, NOT the family default.
- Add a fallback: if the hero dominant is very light (luminance > 0.8), derive from `heroSecondary` instead.

### Defect D — Footer color not contrasting with hero

User expectation (verbatim): "footer should be derived from a SECONDARY color in the hero (not white)". E.g. on Snack Attack (red hero), the yellow "ATTACK!" letters are the eye-catching secondary — footer should be yellow.

**Fix:**
- `lib/palette/extract.ts` should return a `secondary` color that EXCLUDES near-white (luminance > 0.92) and near-black (luminance < 0.08). These are usually background or shadow noise, not the design's actual secondary.
- The resolver should map `palette_custom.heroSecondary` → footer background by default.
- If the chosen secondary has < 3.0 contrast against `heroBackground`, fall back to family accent. (Don't let footer blend into hero.)
- Footer text/accent already have the override flags (added 2026-06-29) and auto-contrast logic; verify those still work.

### Defect E — Silent palette extraction failures on iOS Safari (tablet)

`HeroPaletteAutoSync` catches all errors and silently does nothing. On iOS Safari this happens often:

- `<img>` was created without `crossorigin="anonymous"` BEFORE `src` was set → canvas tainted → `getImageData()` throws `SecurityError` → swallowed → no palette generated → grid stays at template default.

**Fix:**

1. In `lib/palette/hero-pixels.ts`, ensure the `<img>` is created with `crossOrigin = "anonymous"` BEFORE `src` is assigned. Add a unit test that mocks an `<img>` and verifies the attribute order.

2. In `HeroPaletteAutoSync`, when client extraction fails, **fall back to the server endpoint** `/api/templates/palette-from-hero` (which already exists; it uses `sharp` server-side, no CORS issues). Pass just the URL, let the server fetch and extract.

3. Log every failure with Sentry breadcrumb `palette_extraction_failed { reason, heroUrl, ua }` so you can see in prod how often this happens and on what devices.

4. Add a manual "Refresh palette from hero" button in the Colors panel (`components/editor/panels/ColorEditor.tsx`). Calls the same flow on demand. This is the escape hatch users can press when auto-sync didn't fire (e.g. flyer was opened from a draft that already had a palette).

---

## Verification — how to know it works

### Visual checks on these 6 templates (the failure cases)

For each, expect: grid color visibly tied to hero, footer color is a contrasting hero-secondary, footer text always readable.

1. `cleaning-monsoon-home-care-essentials` — purple hero → expect dark-purple grid, gold/cyan footer
2. `snacks-stockup-snack-attack` — red hero with yellow text → expect dark red grid, yellow footer
3. `grocery-weekend-sale-bonanza` — red/orange hero → expect dark red/orange grid, gold footer
4. `dairy-breakfast-fresh-today-better-everyday` — green hero → expect dark green grid, white-or-cream footer
5. `pantry-staples-essential-pick` — blue/yellow hero → expect dark blue grid, yellow footer
6. `marathi-clean-home-healthy-family` — teal hero → expect dark teal grid, contrasting footer

For each, also:
- Manually change the footer bg via ColorEditor → it stays that color
- Replace the hero image → footer + grid AUTOMATICALLY update to match new hero (auto-applied, no Manual flag)

### Automated tests to add

```
lib/flyer/palette-resolver.test.ts
  - "manual override always wins over palette_custom"
  - "auto-applied override re-derives when hero changes"
  - "grid background never matches default when palette_custom exists"
  - "footer secondary excludes near-white and near-black"
  - "footer contrast min 3.0 against hero background"

lib/palette/extract.test.ts
  - "secondary excludes near-white (lum > 0.92)"
  - "secondary excludes near-black (lum < 0.08)"
  - "secondary differs from primary by min hue delta"

lib/palette/hero-pixels.test.ts
  - "crossOrigin attribute is set BEFORE src"
  - "rejects with SecurityError on tainted canvas (mocked)"

components/editor/HeroPaletteAutoSync.test.tsx
  - "falls back to server endpoint when client extraction throws"
  - "Sentry breadcrumb logged on extraction failure"
```

### Manual mobile verification

After deploy to Vercel preview, on a real iPad:
- Open each of the 6 templates above → grid color visible, NOT white
- Open Colors panel → "Refresh palette from hero" button is visible and works
- After bumping `quality={68}` to `quality={55}` on touch devices (perf), images still look acceptable on iPad retina

---

## Performance suggestion

While in `HeroPaletteAutoSync`, defer the extraction to AFTER first canvas paint:
```ts
useEffect(() => {
  const handle = (window.requestIdleCallback ?? window.setTimeout)(() => {
    // existing extraction code
  }, 300)
  return () => (window.cancelIdleCallback ?? window.clearTimeout)(handle)
}, [...])
```
The user shouldn't wait on palette extraction to see the editor.

---

## Constraints (same as other prompts)

- **Never** bump `next` from 14.2.35 or `eslint-config-next` from 14.2.35.
- **Never** add `motion`, `framer-motion`, `locomotive-scroll`, `lenis`, `node-vibrant`. The palette extraction is DELIBERATELY hand-rolled pixel math (`lib/palette/extract.ts`) for this reason.
- **Always** `npx tsc --noEmit` clean before commit.
- **Always** `npx vitest run` and confirm 1025+/1027 still pass.
- **Always** append to `shelfsnap/PROGRESS.md`.
- **Memory note for the palette engine**: this is a complex, load-bearing system. Don't simplify it by ripping out the family fallback or the override flags — they're there for a reason. The bugs are about MISUSE of the flags, not the flags themselves.

## Files you will touch

```
lib/palette/extract.ts                          ← improve secondary selection
lib/palette/hero-pixels.ts                      ← fix crossOrigin order
lib/palette/apply-to-zones.ts                   ← stop setting *Override:true for auto-applied
lib/flyer/palette-resolver.ts                   ← introduce *ManualOverride distinction; strengthen grid derivation
lib/types.ts                                    ← add the two new flags to FlyerZones
components/editor/HeroPaletteAutoSync.tsx       ← server-side fallback + Sentry log
components/editor/panels/ColorEditor.tsx        ← set *ManualOverride on user pick + "Refresh palette" button
components/editor/QuickPaletteBar.tsx           ← set *ManualOverride on user pick
components/editor/canvas/ProductGridZone.tsx    ← always read resolver, never raw zones for surface colors
components/editor/canvas/FooterZone.tsx         ← same
```

## Verification commands

```bash
cd shelfsnap
npx tsc --noEmit
npx vitest run lib/palette lib/flyer/palette-resolver.test.ts components/editor/HeroPaletteAutoSync.test.tsx components/editor/panels/ColorEditor.test.tsx
npx vitest run  # full suite, baseline 1025/1027
```

Then visually open each of the 6 templates above, confirm grid+footer colors match the spec.

## Commit message template

```
Palette pipeline rebuild: hero-derived grid + footer with manual-vs-auto override

- Add productAreaBackgroundManualOverride + footerBackgroundManualOverride flags
  set ONLY by user-picker code paths (ColorEditor, QuickPaletteBar). Auto-applied
  palette no longer disguises as a manual pick → hero changes re-derive cleanly
- resolveFlyerSurfacePalette priority chain documented and tested at all 5 levels
- Grid derivation: when palette_custom.heroDominant exists, ALWAYS darken from
  hero; never fall back to default if hero data is available
- Footer derivation: prefer palette_custom.heroSecondary excluding near-white
  and near-black noise; min 3.0 contrast vs hero or fall back to family accent
- hero-pixels.ts: crossOrigin BEFORE src so iOS Safari doesn't taint
- HeroPaletteAutoSync: server-side fallback on SecurityError + Sentry log on
  every extraction failure + "Refresh palette from hero" button in Colors panel
- Defer extraction to requestIdleCallback so first paint isn't blocked

Verified on 6 production templates (purple, red, green, blue, teal, marathi)
on desktop Chrome + iPad Safari. tsc clean, X/1027 tests pass.
```
