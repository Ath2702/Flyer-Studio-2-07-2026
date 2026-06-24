// Deterministic mapping from extracted swatches to the flyer's TemplateStyle
// roles. Retail conventions are baked in (white product cards, a sale-red price
// badge, a green discount badge) while brand-driven roles (primary/accent/grid/
// footer) come from the hero image. No randomness — same swatches => same roles.

import { DEFAULT_RETAIL_PALETTE } from "@/lib/template-palette"
import type { TemplateStyle } from "@/lib/types"
import type { Swatch } from "./extract"
import { contrastRatio, darken, ensureContrast, lighten, type Rgb } from "./contrast"

export interface RoleResult {
  palette: TemplateStyle
  warnings: string[]
  confidence_score: number
}

export interface RoleOptions {
  // Which ranked accent candidate to use. `0` is the default; the Colors panel
  // increments it on "Regenerate" to deterministically cycle alternatives.
  variant?: number
}

const MIN_VIVID_SATURATION = 0.18
const MIN_VIVID_LUMINANCE = 0.03
const MAX_VIVID_LUMINANCE = 0.9
const MIN_ACCENT_HUE_DELTA = 35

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

export function mapSwatchesToPalette(swatches: Swatch[], options: RoleOptions = {}): RoleResult {
  const warnings: string[] = []
  const variant = Math.max(0, Math.floor(options.variant ?? 0))
  const vivid = swatches.filter(isVivid)

  if (swatches.length === 0) {
    return {
      palette: { ...DEFAULT_RETAIL_PALETTE },
      warnings: ["no-pixels-extracted"],
      confidence_score: 0,
    }
  }

  // primary: the strongest large-area/edge vivid colour, else the most
  // prominent colour. This intentionally favours hero background zones over
  // tiny centered product-label colors.
  let primary: Swatch | undefined = [...vivid].sort((a, b) => backgroundScore(b) - backgroundScore(a))[0]
  if (!primary) {
    primary = swatches[0]
    warnings.push("low-saturation-hero")
  }
  const primaryHex = primary.hex

  // accent: next vivid colour whose hue is clearly different from primary.
  const accentCandidates = vivid
    .filter((s) => s.hex !== primaryHex && hueDelta(s.hue, primary!.hue) >= MIN_ACCENT_HUE_DELTA)
    .sort((a, b) => accentScore(b) - accentScore(a))
  let accentHex: string
  if (accentCandidates.length > 0) {
    accentHex = accentCandidates[variant % accentCandidates.length].hex
  } else {
    // Derive a lightened accent from primary so the palette still belongs to
    // the hero instead of falling back to app-wide red/yellow.
    accentHex = lighten(primaryHex, 0.55)
    warnings.push("accent-derived")
  }

  // Badge colours come from the hero where possible. Red is allowed when the
  // hero actually contains a red sale family, but is no longer universal.
  const redFamily = vivid.find((s) => inHueRange(s, 340, 18) && s.saturation >= 0.4)
  const greenFamily = vivid.find((s) => inHueRange(s, 95, 160) && s.saturation >= 0.3)
  const price_badge_color = redFamily?.hex ?? (contrastRatio(readableText(accentHex), accentHex) >= 4.5 ? accentHex : primaryHex)
  const discount_badge_bg = greenFamily?.hex ?? primaryHex

  const surfaceHex = richSurface(primaryHex)
  const footer_bg = ensureDarkEnough(surfaceHex)
  const footer_text_color = ensureContrast("#FFFFFF", footer_bg, 4.5)
  const grid_bg = surfaceHex
  const card_bg = "#FFFFFF"

  const palette: TemplateStyle = {
    primary_color: primaryHex,
    accent_color: accentHex,
    price_badge_color,
    discount_badge_bg,
    date_badge_color: accentHex,
    grid_border_color: accentHex,
    grid_bg,
    product_area_background_color: grid_bg,
    card_bg,
    footer_bg,
    footer_text_color,
    footer_accent_color: accentHex,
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

  return { palette, warnings, confidence_score: confidence }
}
