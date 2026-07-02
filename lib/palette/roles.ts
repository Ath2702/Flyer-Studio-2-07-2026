// Hero Palette Engine v2 — deterministic mapping from extracted swatches to the
// flyer's TemplateStyle roles. Retail conventions are baked in (white product
// cards, a sale-red price-badge fallback, a green offer badge) while the brand-
// driven surfaces (footer / grid / border / accent) are chosen from the *actual*
// hero colours. No randomness — the same swatches always produce the same roles.
//
// Role intent (see the task spec):
//   footer_bg     = the strongest dark/saturated support colour from the hero.
//   grid_border   = a strong support/primary colour (not always red).
//   grid_bg       = a *very light tint* of that support colour, not a saturated fill.
//   footer_accent = the brightest bright accent that stays legible on the footer.
//   price_badge   = a hero red when present, else the #C61515 fallback only.
//   offer_badge   = a hero green when present, else the green default.
//   card_bg       = always #FFFFFF here (card colour is owned by the Colors module).

import { DEFAULT_PRICE_BADGE_COLOR } from "@/lib/price-badge"
import { DEFAULT_RETAIL_PALETTE } from "@/lib/template-palette"
import type { TemplateStyle } from "@/lib/types"
import type { Swatch } from "./extract"
import { contrastRatio, darken, ensureContrast, lighten, type Rgb } from "./contrast"

const DEFAULT_OFFER_BADGE_COLOR = "#15803D"

export interface RoleResult {
  palette: TemplateStyle
  warnings: string[]
  confidence_score: number
}

export interface RoleSelection extends RoleResult {
  report: PaletteRoleReport
}

export interface RoleOptions {
  // Which ranked accent candidate to use. `0` is the default; the Colors panel
  // increments it on "Regenerate" to deterministically cycle alternatives.
  variant?: number
  // Average colour of the hero's bottom band. When present the grid surface is a
  // lightened tint of it so the grid blends/dissolves into the bottom of the hero.
  bottomColor?: string
  // The hero's true flat BACKGROUND colour (from the top band + side margins, via
  // the dominant bucket — see extractHeroBackgroundColor). When present it is the
  // preferred grid source so the grid reads as the same field as the hero and the
  // white cards sit on a continuation of the background (the "blend" the manual
  // eyedropper pick achieves). Takes priority over bottomColor for the grid.
  backgroundColor?: string
  // Which hero colour drives the footer surface:
  //   "dominant"  → the main hero colour (default; e.g. a blue hero → blue footer)
  //   "secondary" → the secondary/support hero colour (e.g. a gold "dealer" footer)
  //   "classic"   → a safe deep-slate footer (brand-neutral fallback)
  footerSource?: "dominant" | "secondary" | "classic"
}

const CLASSIC_FOOTER_BG = "#1F2937"

export interface RoleDecision {
  hex: string
  reason: string
}

// Dev/debug + test-only report: what was extracted, what won each role, and why.
export interface PaletteRoleReport {
  extracted: string[]
  vivid: string[]
  roles: {
    primary: RoleDecision
    support: RoleDecision
    accent: RoleDecision
    footer_bg: RoleDecision
    footer_text: RoleDecision
    footer_accent: RoleDecision
    grid_border: RoleDecision
    grid_bg: RoleDecision
    price_badge: RoleDecision
    offer_badge: RoleDecision
    date_badge: RoleDecision
    card_bg: RoleDecision
  }
}

const MIN_VIVID_SATURATION = 0.18
const MIN_VIVID_LUMINANCE = 0.03
const MAX_VIVID_LUMINANCE = 0.9
const MIN_SECONDARY_LUMINANCE = 0.08
const MAX_SECONDARY_LUMINANCE = 0.92
const MIN_ACCENT_HUE_DELTA = 35
const MIN_GRID_BORDER_CONTRAST = 1.6
const HERO_GRID_DARKEN_AMOUNT = 0.45

function isVivid(s: Swatch): boolean {
  return (
    s.saturation >= MIN_VIVID_SATURATION &&
    s.luminance >= MIN_VIVID_LUMINANCE &&
    s.luminance <= MAX_VIVID_LUMINANCE
  )
}

function backgroundScore(s: Swatch): number {
  return (s.population * 0.35 + (s.backgroundPopulation ?? s.population) * 0.65) * (0.45 + 0.55 * s.saturation)
}

function accentScore(s: Swatch): number {
  return s.population * (0.25 + 0.75 * s.saturation)
}

// A support colour reads as a deep, saturated surface: weight saturation and
// darkness (low luminance) so a dominant dark-violet/maroon outranks a bright tint.
function supportScore(s: Swatch): number {
  const darkness = 1 - Math.min(1, s.luminance)
  return (s.population * 0.3 + (s.backgroundPopulation ?? s.population) * 0.4) * (0.3 + 0.7 * s.saturation) * (0.5 + 0.5 * darkness)
}

function isUsableSecondary(s: Swatch): boolean {
  return s.luminance > MIN_SECONDARY_LUMINANCE && s.luminance < MAX_SECONDARY_LUMINANCE
}

function hueDelta(a: number, b: number): number {
  const d = Math.abs(a - b) % 360
  return d > 180 ? 360 - d : d
}

function inHueRange(s: Swatch, lo: number, hi: number): boolean {
  // Range may wrap past 360 (e.g. red: 340..20).
  if (lo <= hi) return s.hue >= lo && s.hue <= hi
  return s.hue >= lo || s.hue <= hi
}

function ensureDarkEnough(hex: string): string {
  // Footer must read as a deep brand colour; darken until luminance is low.
  let out = hex
  for (let i = 0; i < 6; i += 1) {
    const lum = relativeLuminanceHex(out)
    if (lum <= 0.14) break
    out = darken(out, 0.3)
  }
  return out
}

function readableText(background: string): string {
  return contrastRatio("#111827", background) >= contrastRatio("#FFFFFF", background) ? "#111827" : "#FFFFFF"
}

function relativeLuminanceHex(hex: string): number {
  const rgb: Rgb = {
    r: parseInt(hex.slice(1, 3), 16),
    g: parseInt(hex.slice(3, 5), 16),
    b: parseInt(hex.slice(5, 7), 16),
  }
  const channel = (v: number) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  }
  return 0.2126 * channel(rgb.r) + 0.7152 * channel(rgb.g) + 0.0722 * channel(rgb.b)
}

function richSurface(hex: string): string {
  const rgb: Rgb = {
    r: parseInt(hex.slice(1, 3), 16),
    g: parseInt(hex.slice(3, 5), 16),
    b: parseInt(hex.slice(5, 7), 16),
  }
  const r = rgb.r / 255
  const g = rgb.g / 255
  const b = rgb.b / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  let h = 0
  let s = 0
  const l = (max + min) / 2

  if (max !== min) {
    const d = max - min
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6
    else if (max === g) h = ((b - r) / d + 2) / 6
    else h = ((r - g) / d + 4) / 6
  }

  if (s < 0.08) return darken(hex, 0.35)

  const nextS = Math.max(s, 0.5)
  const nextL = Math.min(l > 0.68 ? 0.34 : l, 0.38)
  const hueToRgb = (p: number, q: number, tInput: number) => {
    let t = tInput
    if (t < 0) t += 1
    if (t > 1) t -= 1
    if (t < 1 / 6) return p + (q - p) * 6 * t
    if (t < 1 / 2) return q
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6
    return p
  }
  const q = nextL < 0.5 ? nextL * (1 + nextS) : nextL + nextS - nextL * nextS
  const p = 2 * nextL - q
  const toHex = (value: number) => Math.round(value * 255).toString(16).padStart(2, "0")
  return `#${toHex(hueToRgb(p, q, h + 1 / 3))}${toHex(hueToRgb(p, q, h))}${toHex(hueToRgb(p, q, h - 1 / 3))}`.toUpperCase()
}

// A very light, low-saturation tint of a brand hue — used for the grid surface so
// it reads as a faint wash behind white cards, never a saturated colour fill.
function heroGridSurface(hex: string): string {
  return darken(hex, HERO_GRID_DARKEN_AMOUNT)
}

// Grid surface derived from the hero's TRUE flat background. Unlike heroGridSurface
// (which darkens the dominant hue), this keeps the background colour essentially
// as-is so the grid blends into the hero — only nudging lightness when the field
// is so light that white cards/price badges would disappear on it. This matches
// what the manual eyedropper pick produced (grid ≈ hero background = seamless).
function heroBackgroundGridSurface(hex: string): string {
  const lum = relativeLuminanceHex(hex)
  // Very light field (near-white hero) → gentle darken so white cards still read.
  if (lum > 0.6) return darken(hex, 0.3)
  // Already a medium/dark saturated field (purple, navy, maroon) → keep it; this
  // is the seamless-blend case. A hair of darkening steadies card contrast.
  if (lum > 0.2) return darken(hex, 0.08)
  return hex
}

// A lightened tint of the hero's bottom band — keeps the hero hue so the grid
// reads as a continuation of the image, but lifted toward white so white product
// cards, price badges and text stay legible on it (the "safe blend").
function footerSurface(hex: string): string {
  return relativeLuminanceHex(hex) >= 0.45 ? hex : richSurface(hex)
}

function ensureBorderVisible(candidate: string, gridBg: string, fallback: string): string {
  if (contrastRatio(candidate, gridBg) >= MIN_GRID_BORDER_CONTRAST) return candidate
  const adjusted = ensureContrast(candidate, gridBg, MIN_GRID_BORDER_CONTRAST)
  if (contrastRatio(adjusted, gridBg) >= MIN_GRID_BORDER_CONTRAST) return adjusted
  return fallback
}

function ensureAccentContrast(candidate: string, background: string, fallback: string, minRatio: number): string {
  if (contrastRatio(candidate, background) >= minRatio) return candidate
  const adjusted = ensureContrast(candidate, background, minRatio)
  if (contrastRatio(adjusted, background) >= minRatio) return adjusted
  return contrastRatio(fallback, background) >= minRatio ? fallback : readableText(background)
}

/**
 * Engine v2 role selection with a full decision report. `mapSwatchesToPalette`
 * is the thin back-compat wrapper that drops the report.
 */
export function selectPaletteRoles(swatches: Swatch[], options: RoleOptions = {}): RoleSelection {
  const warnings: string[] = []
  const variant = Math.max(0, Math.floor(options.variant ?? 0))
  const vivid = swatches.filter(isVivid)
  const extracted = swatches.map((s) => s.hex)

  if (swatches.length === 0) {
    const palette = { ...DEFAULT_RETAIL_PALETTE }
    return {
      palette,
      warnings: ["no-pixels-extracted"],
      confidence_score: 0,
      report: emptyReport(palette),
    }
  }

  // primary: the strongest large-area/edge vivid colour, else the most prominent
  // colour. Favours hero background zones over tiny centered product labels.
  let primary: Swatch | undefined = [...vivid].sort((a, b) => backgroundScore(b) - backgroundScore(a))[0]
  let primaryReason = "strongest saturated background colour"
  if (!primary) {
    primary = swatches[0]
    primaryReason = "no vivid colour — fell back to the most prominent swatch"
    warnings.push("low-saturation-hero")
  }
  const primaryHex = primary.hex

  // support: the secondary distinct deep colour. Kept for the report and used as
  // an alternative border colour — but the SURFACES (footer/grid/border) are
  // driven by the dominant `primary` so a purple hero yields purple surfaces, not
  // a surface tinted by a small red basket/product accent.
  const supportCandidates = vivid
    .filter((s) => s.hex !== primaryHex && isUsableSecondary(s) && hueDelta(s.hue, primary!.hue) >= MIN_ACCENT_HUE_DELTA)
    .sort((a, b) => supportScore(b) - supportScore(a))
  const sameHueSupportCandidates = vivid
    .filter((s) => s.hex !== primaryHex && isUsableSecondary(s))
    .sort((a, b) => supportScore(b) - supportScore(a))
  const support = supportCandidates[0] ?? sameHueSupportCandidates[0] ?? primary
  const supportHex = support.hex
  const supportReason = supportCandidates[0]
    ? "strongest deep/saturated colour after primary"
    : "single dominant hue — support mirrors primary"

  // accent: a vivid colour with a clearly different hue from primary (bright pop).
  const accentCandidates = vivid
    .filter((s) => s.hex !== primaryHex && hueDelta(s.hue, primary!.hue) >= MIN_ACCENT_HUE_DELTA)
    .sort((a, b) => accentScore(b) - accentScore(a))
  let accentHex: string
  let accentReason: string
  if (accentCandidates.length > 0) {
    accentHex = accentCandidates[variant % accentCandidates.length].hex
    accentReason = `brightest off-hue accent (variant ${variant % accentCandidates.length})`
  } else {
    accentHex = lighten(primaryHex, 0.55)
    accentReason = "no distinct accent — lightened primary"
    warnings.push("accent-derived")
  }

  // Badge colours: a real hero red/green wins; otherwise the retail fallbacks.
  const redFamily = vivid.find((s) => inHueRange(s, 340, 18) && s.saturation >= 0.4)
  const greenFamily = vivid.find((s) => inHueRange(s, 95, 160) && s.saturation >= 0.3)
  const price_badge_color = redFamily?.hex ?? DEFAULT_PRICE_BADGE_COLOR
  const discount_badge_bg = greenFamily?.hex ?? DEFAULT_OFFER_BADGE_COLOR
  const priceReason = redFamily ? "hero red sale colour" : "no hero red — #C61515 price fallback"
  const offerReason = greenFamily ? "hero green colour" : "no hero green — green offer default"

  // footer_bg: the dominant hero colour, darkened until it reads as a strong brand
  // surface. This is what makes a purple/violet hero get a purple footer instead
  // of an unrelated family red.
  const footerSource = options.footerSource ?? "secondary"
  const footer_bg =
    footerSource === "classic"
      ? CLASSIC_FOOTER_BG
      : footerSource === "secondary"
        ? footerSurface(supportHex)
        : ensureDarkEnough(richSurface(primaryHex))
  const footerReason =
    footerSource === "classic"
      ? "classic deep-slate footer"
      : footerSource === "secondary"
        ? "darkened secondary hero colour"
        : "darkened dominant hero colour"
  const footer_text_color = ensureContrast(readableText(footer_bg), footer_bg, 4.5)

  // grid_bg source priority:
  //   1. the hero's TRUE flat background (top+side edges, dominant bucket) — best
  //      "blend" and what fixes the green-grid-on-purple-hero bug, kept close to
  //      the actual background colour rather than darkened into a new shade;
  //   2. else the hero BOTTOM band (legacy blend-into-bottom behaviour);
  //   3. else a darkened tint of the dominant hue.
  const normalizeOptionHex = (value: unknown): string | null => {
    if (typeof value !== "string" || !/^#?[0-9a-fA-F]{6}$/.test(value.trim())) return null
    const t = value.trim()
    return (t.startsWith("#") ? t : `#${t}`).toUpperCase()
  }
  const backgroundColor = normalizeOptionHex(options.backgroundColor)
  const bottomColor = normalizeOptionHex(options.bottomColor)
  const defaultGridSource = primary.luminance > 0.8 ? supportHex : primaryHex

  let grid_bg: string
  let gridReason: string
  if (backgroundColor && relativeLuminanceHex(backgroundColor) <= 0.92) {
    grid_bg = heroBackgroundGridSurface(backgroundColor)
    gridReason = "hero background field (blends with hero)"
  } else if (bottomColor && relativeLuminanceHex(bottomColor) <= 0.8) {
    grid_bg = heroGridSurface(bottomColor)
    gridReason = "darkened hero bottom band"
  } else {
    grid_bg = heroGridSurface(defaultGridSource)
    gridReason = "darkened dominant hero hue"
  }

  // grid_border: the dominant colour kept visible on the light grid; falls back to
  // the secondary support colour, then the accent, if contrast is insufficient.
  const grid_border_color = ensureBorderVisible(primaryHex, grid_bg, ensureBorderVisible(supportHex, grid_bg, accentHex))
  const borderReason = grid_border_color === primaryHex ? "dominant primary colour" : "primary adjusted/replaced for grid contrast"

  // footer_accent: the brightest accent, made legible against the footer.
  const footer_accent_color = ensureAccentContrast(accentHex, footer_bg, footer_text_color, 3)

  const card_bg = "#FFFFFF"

  const palette: TemplateStyle = {
    primary_color: primaryHex,
    accent_color: accentHex,
    price_badge_color,
    discount_badge_bg,
    date_badge_color: accentHex,
    grid_border_color,
    grid_bg,
    product_area_background_color: grid_bg,
    card_bg,
    footer_bg,
    footer_text_color,
    footer_accent_color,
  }

  // Confidence: distinct vivid colours + how much of the image the top swatches
  // cover. Low variety or a washed-out hero lowers the score.
  const coverage = swatches.slice(0, 5).reduce((sum, s) => sum + s.population, 0)
  const varietyScore = Math.min(vivid.length, 4) / 4
  let confidence = 0.25 + 0.45 * varietyScore + 0.3 * Math.min(coverage, 1)
  if (warnings.includes("low-saturation-hero")) confidence -= 0.25
  if (warnings.includes("accent-derived")) confidence -= 0.1
  if (vivid.length <= 1) warnings.push("low-color-variety")
  confidence = Math.max(0, Math.min(1, Number(confidence.toFixed(3))))

  const report: PaletteRoleReport = {
    extracted,
    vivid: vivid.map((s) => s.hex),
    roles: {
      primary: { hex: primaryHex, reason: primaryReason },
      support: { hex: supportHex, reason: supportReason },
      accent: { hex: accentHex, reason: accentReason },
      footer_bg: { hex: footer_bg, reason: footerReason },
      footer_text: { hex: footer_text_color, reason: "auto-contrast against footer_bg (>=4.5)" },
      footer_accent: { hex: footer_accent_color, reason: "brightest accent, contrast-safe on footer" },
      grid_border: { hex: grid_border_color, reason: borderReason },
      grid_bg: { hex: grid_bg, reason: gridReason },
      price_badge: { hex: price_badge_color, reason: priceReason },
      offer_badge: { hex: discount_badge_bg, reason: offerReason },
      date_badge: { hex: accentHex, reason: "accent/highlight colour" },
      card_bg: { hex: card_bg, reason: "always white unless explicitly overridden" },
    },
  }

  return { palette, warnings, confidence_score: confidence, report }
}

function emptyReport(palette: TemplateStyle): PaletteRoleReport {
  const decision = (hex: string, reason: string): RoleDecision => ({ hex, reason })
  return {
    extracted: [],
    vivid: [],
    roles: {
      primary: decision(palette.primary_color, "no pixels — retail default"),
      support: decision(palette.footer_bg, "no pixels — retail default"),
      accent: decision(palette.accent_color, "no pixels — retail default"),
      footer_bg: decision(palette.footer_bg, "no pixels — retail default"),
      footer_text: decision(palette.footer_text_color, "no pixels — retail default"),
      footer_accent: decision(palette.footer_accent_color, "no pixels — retail default"),
      grid_border: decision(palette.grid_border_color, "no pixels — retail default"),
      grid_bg: decision(palette.grid_bg, "no pixels — retail default"),
      price_badge: decision(palette.price_badge_color, "no pixels — #C61515 fallback"),
      offer_badge: decision(palette.discount_badge_bg, "no pixels — green default"),
      date_badge: decision(palette.accent_color, "no pixels — retail default"),
      card_bg: decision(palette.card_bg, "always white"),
    },
  }
}

export function mapSwatchesToPalette(swatches: Swatch[], options: RoleOptions = {}): RoleResult {
  const { palette, warnings, confidence_score } = selectPaletteRoles(swatches, options)
  return { palette, warnings, confidence_score }
}
