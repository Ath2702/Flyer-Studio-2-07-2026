// Auto Palette Engine v1 — deterministic public surface.
// Given raw RGBA pixels from a hero image it produces a `style_json` wrapper
// (palette_source / extracted_colors / palette / confidence_score / warnings).

import type { TemplateStyle } from "@/lib/types"
import { extractHeroBackgroundColor, extractHeroBottomColor, extractSwatches, type ExtractOptions } from "./extract"
import { mapSwatchesToPalette, type RoleOptions } from "./roles"
import { buildPaletteWrapper, PALETTE_ENGINE_VERSION, type PaletteWrapper } from "./wrapper"
import { contrastRatio, ensureContrast } from "./contrast"

export * from "./contrast"
export * from "./extract"
export * from "./roles"
export * from "./wrapper"

export interface BuildPaletteOptions extends ExtractOptions, RoleOptions {
  source?: PaletteWrapper["palette_source"]
  imageHash?: string
  generatedAt?: string
}

export function buildPaletteFromPixels(pixels: ArrayLike<number>, options: BuildPaletteOptions = {}): PaletteWrapper {
  const swatches = extractSwatches(pixels, options)
  // Sample the hero's true flat background (top + side edges) so the grid blends
  // into the hero field; fall back to the bottom band for legacy behaviour.
  const backgroundColor = options.backgroundColor ?? extractHeroBackgroundColor(pixels, options) ?? undefined
  const bottomColor = options.bottomColor ?? extractHeroBottomColor(pixels, options) ?? undefined
  const { palette, warnings, confidence_score } = mapSwatchesToPalette(swatches, { ...options, backgroundColor, bottomColor })
  return buildPaletteWrapper({
    palette,
    extracted_colors: swatches.map((s) => s.hex),
    confidence_score,
    warnings,
    source: options.source ?? "hero-auto",
    generatedAt: options.generatedAt,
    imageHash: options.imageHash,
    engineVersion: PALETTE_ENGINE_VERSION,
  })
}

// The four contrast pairs that must stay legible on a flyer. "Use safe contrast"
// runs every pairing through `ensureContrast` and reports which were adjusted.
export interface SafeContrastResult {
  palette: TemplateStyle
  adjusted: string[]
}

export function applySafeContrast(palette: TemplateStyle, minRatio = 4.5): SafeContrastResult {
  const next: TemplateStyle = { ...palette }
  const adjusted: string[] = []

  const fixedFooter = ensureContrast(palette.footer_text_color, palette.footer_bg, minRatio)
  if (fixedFooter !== palette.footer_text_color && contrastRatio(palette.footer_text_color, palette.footer_bg) < minRatio) {
    next.footer_text_color = fixedFooter
    adjusted.push("footer_text_color")
  }

  // Price/discount badges carry white text in the UI — keep the badge dark
  // enough that white stays legible on it.
  const fixedPrice = ensureContrast(palette.price_badge_color, "#FFFFFF", minRatio)
  if (contrastRatio(palette.price_badge_color, "#FFFFFF") < minRatio) {
    next.price_badge_color = fixedPrice
    adjusted.push("price_badge_color")
  }
  const fixedDiscount = ensureContrast(palette.discount_badge_bg, "#FFFFFF", minRatio)
  if (contrastRatio(palette.discount_badge_bg, "#FFFFFF") < minRatio) {
    next.discount_badge_bg = fixedDiscount
    adjusted.push("discount_badge_bg")
  }

  // Grid border should be visible against the (light) grid background.
  const fixedBorder = ensureContrast(palette.grid_border_color, palette.grid_bg, 1.6)
  if (contrastRatio(palette.grid_border_color, palette.grid_bg) < 1.6) {
    next.grid_border_color = fixedBorder
    adjusted.push("grid_border_color")
  }

  return { palette: next, adjusted }
}
