// The `style_json` wrapper persisted on templates/flyers. New palettes use
// `palette_custom` role names, while `palette` remains for flat TemplateStyle
// compatibility with older editor/export code.

import type { TemplateStyle } from "@/lib/types"
import { DEFAULT_PRICE_BADGE_COLOR } from "@/lib/price-badge"
import { contrastRatio, darken, ensureContrast, lighten, normalizeHex } from "./contrast"

export type PaletteSource = "hero-auto" | "manual" | "fallback" | "auto_v1" | "auto_v1_gemini" | "template_default"

// Bump when the deterministic engine's role math changes in a way that should
// invalidate previously auto-extracted palettes. v2 = grid sourced from the hero's
// true background field (top/side edges) instead of the product-contaminated bottom
// band. A hero-auto wrapper stamped with an older/absent version is treated as stale
// and recomputed (free, deterministic) the next time its flyer opens.
export const PALETTE_ENGINE_VERSION = 2

export interface FlyerPaletteCustom {
  heroDominant: string
  heroBackground: string
  heroSecondary: string
  accent: string
  gridBackground: string
  gridGutter: string
  gridBorder: string
  footerBackground: string
  footerText: string
  footerAccent: string
  priceBadgeBackground: string
  priceBadgeText: string
  dateBadgeBackground: string
  dateBadgeText: string
  cardBackground: string
  productNameBackground: string
  cardBorder: string
}

export interface PaletteWrapper {
  palette_source: PaletteSource
  palette_last_generated: string
  palette_image_hash?: string
  palette_engine_version?: number
  palette_custom: FlyerPaletteCustom
  extracted_colors: string[]
  palette: TemplateStyle
  confidence_score: number
  warnings: string[]
}

export function isPaletteWrapper(value: unknown): value is PaletteWrapper {
  if (!value || typeof value !== "object") return false
  const record = value as Record<string, unknown>
  return (
    (typeof record.palette === "object" && record.palette !== null) ||
    (typeof record.palette_custom === "object" && record.palette_custom !== null)
  )
}

export interface BuildWrapperInput {
  palette: TemplateStyle
  palette_custom?: Partial<FlyerPaletteCustom>
  extracted_colors?: string[]
  confidence_score?: number
  warnings?: string[]
  source?: PaletteSource
  generatedAt?: string
  imageHash?: string
  engineVersion?: number
}

export function buildPaletteWrapper(input: BuildWrapperInput): PaletteWrapper {
  const palette_custom = normalizePaletteCustom({
    ...paletteCustomFromTemplateStyle(input.palette),
    ...(input.palette_custom ?? {}),
  })

  return {
    palette_source: input.source ?? "hero-auto",
    palette_last_generated: input.generatedAt ?? new Date().toISOString(),
    ...(input.imageHash ? { palette_image_hash: input.imageHash } : {}),
    ...(input.engineVersion !== undefined ? { palette_engine_version: input.engineVersion } : {}),
    palette_custom,
    extracted_colors: (input.extracted_colors ?? []).map(normalizeHex),
    palette: {
      ...input.palette,
      ...templateStyleFromPaletteCustom(palette_custom),
    },
    confidence_score: clampScore(input.confidence_score ?? 0),
    warnings: [...(input.warnings ?? [])],
  }
}

function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 0
  if (value < 0) return 0
  if (value > 1) return 1
  return value
}

function readableText(background: string): string {
  return contrastRatio("#111827", background) >= contrastRatio("#FFFFFF", background) ? "#111827" : "#FFFFFF"
}

function readableAccent(candidate: string, background: string, fallback: string, minRatio: number): string {
  const normalized = normalizeHex(candidate)
  if (contrastRatio(normalized, background) >= minRatio) return normalized

  const adjusted = ensureContrast(normalized, background, minRatio)
  if (contrastRatio(adjusted, background) >= minRatio) return adjusted

  const fallbackColor = normalizeHex(fallback)
  if (contrastRatio(fallbackColor, background) >= minRatio) return fallbackColor

  return readableText(background)
}

function color(value: unknown, fallback: string): string {
  return typeof value === "string" ? normalizeHex(value) : normalizeHex(fallback)
}

function normalizePaletteCustom(input: Partial<FlyerPaletteCustom>): FlyerPaletteCustom {
  const heroDominant = color(input.heroDominant, "#0F766E")
  const accent = color(input.accent, lighten(heroDominant, 0.55))
  const gridBackground = color(input.gridBackground, darken(heroDominant, 0.3))
  const gridGutter = color(input.gridGutter, darken(gridBackground, 0.18))
  const footerBackground = color(input.footerBackground, darken(color(input.heroSecondary, heroDominant), 0.35))
  const footerText = readableAccent(color(input.footerText, readableText(footerBackground)), footerBackground, readableText(footerBackground), 4.5)
  const footerAccent = readableAccent(color(input.footerAccent, accent), footerBackground, footerText, 3)
  const priceBadgeBackground = color(input.priceBadgeBackground, DEFAULT_PRICE_BADGE_COLOR)
  const dateBadgeBackground = color(input.dateBadgeBackground, accent)
  const cardBackground = "#FFFFFF"
  const productNameBackground = color(input.productNameBackground ?? input.cardBackground, "#FFFFFF")

  return {
    heroDominant,
    heroBackground: color(input.heroBackground, lighten(heroDominant, 0.86)),
    heroSecondary: color(input.heroSecondary, footerBackground),
    accent,
    gridBackground,
    gridGutter,
    gridBorder: readableAccent(color(input.gridBorder, accent), gridBackground, accent, 1.6),
    footerBackground,
    footerText,
    footerAccent,
    priceBadgeBackground,
    priceBadgeText: readableAccent(color(input.priceBadgeText, readableText(priceBadgeBackground)), priceBadgeBackground, readableText(priceBadgeBackground), 4.5),
    dateBadgeBackground,
    dateBadgeText: readableAccent(color(input.dateBadgeText, readableText(dateBadgeBackground)), dateBadgeBackground, readableText(dateBadgeBackground), 4.5),
    cardBackground,
    productNameBackground,
    cardBorder: color(input.cardBorder, readableAccent(lighten(gridBackground, 0.5), cardBackground, gridBackground, 1.25)),
  }
}

export function paletteCustomFromTemplateStyle(palette: TemplateStyle): FlyerPaletteCustom {
  const heroDominant = normalizeHex(palette.primary_color)
  const accent = normalizeHex(palette.accent_color)
  const gridBackground = normalizeHex(palette.product_area_background_color ?? palette.grid_bg)
  const footerBackground = normalizeHex(palette.footer_background_color ?? palette.footer_bg)
  const priceBadgeBackground = normalizeHex(palette.price_badge_color)
  const dateBadgeBackground = normalizeHex(palette.date_badge_color ?? accent)

  return normalizePaletteCustom({
    heroDominant,
    heroBackground: normalizeHex(palette.header_background_color ?? lighten(heroDominant, 0.86)),
    heroSecondary: footerBackground,
    accent,
    gridBackground,
    gridGutter: darken(gridBackground, 0.18),
    gridBorder: normalizeHex(palette.grid_border_color),
    footerBackground,
    footerText: normalizeHex(palette.footer_text_color),
    footerAccent: normalizeHex(palette.footer_accent_color),
    priceBadgeBackground,
    priceBadgeText: readableText(priceBadgeBackground),
    dateBadgeBackground,
    dateBadgeText: readableText(dateBadgeBackground),
    cardBackground: "#FFFFFF",
    productNameBackground: normalizeHex(palette.product_name_background_color ?? "#FFFFFF"),
  })
}

export function templateStyleFromPaletteCustom(custom: Partial<FlyerPaletteCustom>): Partial<TemplateStyle> {
  const normalized = normalizePaletteCustom(custom)
  return {
    primary_color: normalized.heroDominant,
    accent_color: normalized.accent,
    header_background_color: normalized.heroBackground,
    price_badge_color: normalized.priceBadgeBackground,
    date_badge_color: normalized.dateBadgeBackground,
    grid_border_color: normalized.gridBorder,
    grid_bg: normalized.gridBackground,
    product_area_background_color: normalized.gridBackground,
    card_bg: normalized.cardBackground,
    product_card_background_color: normalized.cardBackground,
    card_background_color: normalized.cardBackground,
    product_name_background_color: normalized.productNameBackground,
    footer_bg: normalized.footerBackground,
    footer_background_color: normalized.footerBackground,
    footer_text_color: normalized.footerText,
    footer_accent_color: normalized.footerAccent,
  }
}

// Pulls the flat palette out of either a wrapper or an already-flat style.
// Returns a partial so callers can merge it over their defaults.
export function unwrapPalette(
  value: PaletteWrapper | Partial<TemplateStyle> | Record<string, unknown> | null | undefined
): Partial<TemplateStyle> {
  if (!value) return {}
  if (isPaletteWrapper(value)) {
    const record = value as PaletteWrapper
    return {
      ...(record.palette ?? {}),
      ...(record.palette_custom ? templateStyleFromPaletteCustom(record.palette_custom) : {}),
    }
  }
  return value as Partial<TemplateStyle>
}
