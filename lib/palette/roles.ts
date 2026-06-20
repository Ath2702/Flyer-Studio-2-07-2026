// Deterministic mapping from extracted swatches to the flyer's TemplateStyle
// roles. Retail conventions are baked in (white product cards, a sale-red price
// badge, a green discount badge) while brand-driven roles (primary/accent/grid/
// footer) come from the hero image. No randomness — same swatches => same roles.

import { DEFAULT_RETAIL_PALETTE } from "@/lib/template-palette"
import type { TemplateStyle } from "@/lib/types"
import type { Swatch } from "./extract"
import { darken, ensureContrast, lighten, type Rgb } from "./contrast"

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

  // primary: the most prominent vivid colour, else the most prominent colour.
  let primary: Swatch | undefined = vivid[0]
  if (!primary) {
    primary = swatches[0]
    warnings.push("low-saturation-hero")
  }
  const primaryHex = primary.hex

  // accent: next vivid colour whose hue is clearly different from primary.
  const accentCandidates = vivid.filter((s) => s.hex !== primaryHex && hueDelta(s.hue, primary!.hue) >= MIN_ACCENT_HUE_DELTA)
  let accentHex: string
  if (accentCandidates.length > 0) {
    accentHex = accentCandidates[variant % accentCandidates.length].hex
  } else {
    // Derive a complementary-ish accent from primary so the palette still varies.
    accentHex = DEFAULT_RETAIL_PALETTE.accent_color
    warnings.push("accent-derived")
  }

  // Retail-convention badges, biased toward extracted colours when a matching
  // hue family is present in the hero.
  const redFamily = vivid.find((s) => inHueRange(s, 340, 18) && s.saturation >= 0.4)
  const greenFamily = vivid.find((s) => inHueRange(s, 95, 160) && s.saturation >= 0.3)
  const price_badge_color = redFamily?.hex ?? DEFAULT_RETAIL_PALETTE.price_badge_color
  const discount_badge_bg = greenFamily?.hex ?? DEFAULT_RETAIL_PALETTE.discount_badge_bg

  const footer_bg = ensureDarkEnough(primaryHex)
  const footer_text_color = ensureContrast("#FFFFFF", footer_bg, 4.5)
  const grid_bg = lighten(primaryHex, 0.9)
  const card_bg = "#FFFFFF"

  const palette: TemplateStyle = {
    primary_color: primaryHex,
    accent_color: accentHex,
    price_badge_color,
    discount_badge_bg,
    grid_border_color: accentHex,
    grid_bg,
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
