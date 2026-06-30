# Codex prompt — Footer default color should pull the hero's *contrasting* secondary, not a darkened primary

Paste this whole file as the Codex task. It is self-contained.

---

## Goal

Make the **auto** footer color (no user override) intentionally **contrast** with the hero
instead of blending into it. Today a snack-attack red flyer gets a dark-red footer that
disappears into the red hero; a cleaning-purple flyer gets a violet footer that disappears
into the violet hero. Users currently have to manually override every flyer with a
contrasting color (the yellow "ATTACK" accent, or the Ariel/Dettol green). This task makes
the resolver do that automatically and consistently per template family.

This is a behavior change in `shelfsnap/lib/flyer/palette-resolver.ts` ONLY. Do NOT
touch the editor UI, the override-flag system (`footerTextColorOverride`,
`footerAccentColorOverride`, `footerBackgroundOverride`), or `apply-to-zones.ts`. Those
already work — verify by reading them first.

## Required reading before changing anything

1. `shelfsnap/lib/flyer/palette-resolver.ts` — the whole file. Pay attention to:
   - `classifyPaletteFamily()` and the `FAMILY_PALETTES` table
   - `styleSecondary()`, `safeAutoFooterBackground()`, `guardSurfacePrimary()`
   - The footer derivation block (≈ lines 504–520) and the existing override checks
2. `shelfsnap/lib/flyer/palette-resolver.test.ts` — the entire suite. Understand the
   existing assertions before you change any of them. The 2026-06-29 commit introduced
   `footerTextColorOverride` / `footerAccentColorOverride` flags — your changes must NOT
   regress that contract.
3. `shelfsnap/lib/palette/extract.ts` and `shelfsnap/lib/palette/roles.ts` — these are what
   produce `palette_custom` from hero pixels. The fields you can rely on inside
   `customPaletteFromStyleJson()` are documented there. In particular:
   `heroDominant`, `heroSecondary`, `accent`, `footerBackground`, `footerText`.
4. `shelfsnap/components/editor/HeroPaletteAutoSync.tsx` — where the hero-derived palette
   is written to `zones.style_json` on a fresh flyer open. You should NOT change this; just
   know that when a real hero extraction has happened, `zones.style_json.palette_custom`
   exists and contains the genuine hero colors.

## The hard rules (acceptance criteria)

### Rule 1 — Footer background is the hero's *contrast* color, not its primary

When NONE of `footerBackgroundOverride`, `footerTextColorOverride`,
`footerAccentColorOverride` are true (i.e., user hasn't customized the footer) AND no
`palette_custom.footerBackground` was written by the extractor, the footer background must
NOT be the same hue lane as the hero primary.

Define "same hue lane" as: hue distance ≤ 30° on the HSL hue wheel after `colorStats(...)`.

When the would-be footer color (currently `secondary` from `styleSecondary`) falls inside
the hero primary's hue lane, the resolver MUST instead pick the family's *accent* (or, when
present, `custom.accent` / `templateAccent`). Examples:

| Family       | Hero primary | Old auto footer (blends) | New auto footer (contrasts) |
| ------------ | ------------ | ------------------------ | --------------------------- |
| red-sale     | #B91C1C      | #7A120F (dark red)       | #FFD700 (gold accent)       |
| monsoon      | #0277BD      | #0F3A5B (dark blue)      | #38BDF8 → fallback dark contrast |
| cleaning     | #0288D1      | #0F3A5B                  | #14B8A6 (teal accent)       |
| snacks       | #6A1B9A      | #831843 (dark magenta)   | #FFB300 (warm accent)       |
| dairy        | #1D4ED8      | #0F2F66                  | #FACC15 (yellow accent)     |

`fresh`, `hygiene`, `warm-grocery`, `masala`, `generic` keep their current secondary unless
that secondary is inside the primary hue lane — same rule applies.

### Rule 2 — Genuine `palette_custom.footerBackground` always wins

If `custom.footerBackground` is set (real hero extraction produced one), trust it as-is —
do NOT apply the contrast guard. The Auto Palette engine already does the smart picking
when it has real pixel data; don't second-guess it. Only the *family fallback* path should
get the new contrast guard.

### Rule 3 — Text and accent must remain readable

After your change, the resolver's existing `ensureReadableText` /
`ensureAccentContrast` calls must still produce a passing footer text on the new
footer background. This is verified by an existing test ("ensures footer text contrast
≥ 4.5 across all sample templates"). If you break that test, you broke this rule. Do not
weaken the 4.5/3 thresholds.

### Rule 4 — Surface-primary hue guard still applies to the grid

The `guardSurfacePrimary()` logic that keeps grids in-family must continue to work
unchanged. Your new contrast logic applies only to the footer background derivation, NOT
to `surfacePrimary` or `gridBackground`.

### Rule 5 — Customized flyers untouched

Snapshot test: for every flyer that has any of the three override flags set, the resolved
footer background must be byte-identical before and after your change.

## What to implement

1. Add a small pure helper `pickContrastingFamilyFooter(primary, family, custom)` near
   `styleSecondary`. Logic:
   - If `custom.accent` exists and its hue distance to `primary` is > 30°, return it.
   - Else if `FAMILY_PALETTES[family].accent` has hue distance > 30° to `primary`, return
     that accent.
   - Else fall back to the family's secondary (existing behavior). For `red-sale`
     specifically, prefer `#FFD700` over secondary if neither hue test passes (the
     yellow/gold sale accent is the iconic contrast).
2. In the footer derivation block, when `hasCustomFooterBackground === false` AND
   `custom.footerBackground` is undefined, the chain becomes:
   ```ts
   const familyAuto = pickContrastingFamilyFooter(surfacePrimary, family, custom)
   const rawFooterBackground = familyAuto
   ```
   instead of falling straight to `secondary`. `safeAutoFooterBackground()` still runs
   after to guard against near-white auto colors.
3. Add a `hueDistance(a, b)` helper that returns the smallest angular distance between two
   hex colors' hues (0–180°). Use `hueOf(hexToRgb(...))` from `lib/palette/contrast.ts`.

## Tests you must add (all in `lib/flyer/palette-resolver.test.ts`)

1. `auto footer for a red-sale family hero is not red`: build zones for `weekend-big-deals`
   (or any red-sale template), no overrides, no `palette_custom`. Assert
   `result.footerBackground` is NOT inside hue lane of `result.heroDominant`.
2. `auto footer for a monsoon family hero is not deep blue`: same setup with a monsoon
   template.
3. `custom.footerBackground from palette_custom always wins`: set
   `zones.style_json.palette_custom.footerBackground = "#ABCDEF"`. Assert
   `result.footerBackground === "#ABCDEF"` regardless of family.
4. `customized footers are untouched`: snapshot a flyer with `footerBackgroundOverride =
   true` before and after the change in isolated commits — show in PR description.
5. `text/accent contrast holds for new auto footers`: loop every sample template, no
   overrides, assert `contrastRatio(result.footerText, result.footerBackground) >= 4.5`
   AND `contrastRatio(result.footerAccent, result.footerBackground) >= 3`.

## What you must NOT do

- Do not add new dependencies. The repo bans `motion`, `framer-motion`, `node-vibrant`,
  etc. Pure functions only.
- Do not change `next` (pinned to 14.2.35), `eslint`, or any other package versions.
- Do not refactor `apply-to-zones.ts`, `HeroPaletteAutoSync.tsx`, or the editor UI.
- Do not lower the contrast thresholds (`MIN_FOOTER_TEXT_CONTRAST = 4.5`,
  `MIN_FOOTER_ACCENT_CONTRAST = 3`).
- Do not touch grid/`gridBackground` logic.
- Do not skip the customized-flyers snapshot test.

## Verification commands

```bash
cd shelfsnap
npx tsc --noEmit
npx vitest run lib/flyer/palette-resolver.test.ts components/editor/canvas/FooterZone.test.tsx components/editor/canvas/ProductGridZone.test.tsx components/editor/QuickPaletteBar.test.tsx --testTimeout=15000
```

All tests must pass. Add the new tests; don't delete or weaken existing ones.

## Deliverable

A single PR titled `palette: auto footer color contrasts with hero instead of blending`.
The PR description must include:

- Before/after table of footer hex for: snack-attack (red-sale), clean-today (cleaning),
  monsoon-essentials (monsoon), dairy-breakfast (dairy), snacks-namkeen (snacks).
- Confirmation that the snapshot of an already-customized flyer is byte-identical.
- Output of the verification commands.

Log the work in `shelfsnap/PROGRESS.md` at the top per the repo's STANDING RULE in
`CLAUDE.md`.
