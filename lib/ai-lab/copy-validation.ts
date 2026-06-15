import type { AILabGenerationResult } from "@/lib/ai-lab/types"
import type { QuickGridLayoutId, TemplateStyle } from "@/lib/types"

// Shared validation for AI Lab flyer copy. Used by every provider (Gemini, OpenAI, ...)
// so the JSON contract returned to the editor is identical regardless of which model ran.

export type CopyResult = Omit<AILabGenerationResult, "hero_image_url">

export const AI_LAB_REQUIRED_STRING_FIELDS = [
  "offer_headline",
  "offer_subheadline",
  "offer_date_text",
  "primary_color",
  "accent_color",
  "card_background_color",
  "product_area_background",
  "footer_background_color",
  "footer_text_color",
  "price_badge_color",
  "offer_badge_color",
] as const

const AI_LAB_PALETTE_FIELD_ALIASES = {
  primary_color: ["primary_color"],
  accent_color: ["accent_color"],
  grid_bg: ["product_area_background_color", "grid_bg"],
  card_bg: ["product_card_background_color", "card_background_color", "card_bg"],
  grid_border_color: ["grid_border_color"],
  price_badge_color: ["price_badge_color"],
  discount_badge_bg: ["discount_badge_color", "discount_badge_bg"],
  footer_bg: ["footer_background_color", "footer_bg"],
  footer_text_color: ["footer_text_color"],
  footer_accent_color: ["footer_accent_color"],
} as const

export const AI_LAB_LAYOUTS: QuickGridLayoutId[] = [
  "uniform-grid",
  "hero-top-left",
  "center-stage",
  "twin-peaks",
  "banner-breaker",
  "mosaic",
  "footer-feature",
  "magazine-zigzag",
  "checkerboard",
  "railroad",
]

export function stripJsonFence(text: string) {
  return text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim()
}

export function isHexColor(value: string) {
  return /^#[0-9a-fA-F]{6}$/.test(value)
}

function fallbackPalette(object: Record<string, unknown>): TemplateStyle {
  const primaryColor = String(object.primary_color)
  const accentColor = String(object.accent_color)
  const gridBg = String(object.product_area_background)
  const cardBg = String(object.card_background_color)
  const discountBadge = String(object.offer_badge_color)
  const footerBg = String(object.footer_background_color)

  return {
    primary_color: primaryColor,
    accent_color: accentColor,
    header_background_color: primaryColor,
    grid_bg: gridBg,
    product_area_background_color: gridBg,
    card_bg: cardBg,
    product_card_background_color: cardBg,
    card_background_color: cardBg,
    grid_border_color: accentColor,
    price_badge_color: String(object.price_badge_color),
    discount_badge_bg: discountBadge,
    discount_badge_color: discountBadge,
    mrp_badge_color: accentColor,
    date_badge_color: accentColor,
    footer_bg: footerBg,
    footer_background_color: footerBg,
    footer_text_color: String(object.footer_text_color),
    footer_accent_color: accentColor,
  }
}

function readPaletteColor(
  palette: Record<string, unknown>,
  providerLabel: string,
  field: string,
  aliases: readonly string[]
) {
  for (const alias of aliases) {
    if (!(alias in palette)) continue
    if (typeof palette[alias] !== "string" || !String(palette[alias]).trim()) {
      throw new Error(`${providerLabel} response is missing required field: palette.${alias}`)
    }
    if (!isHexColor(String(palette[alias]))) {
      throw new Error(`${providerLabel} response field palette.${alias} must be a 6-digit hex color`)
    }
    return String(palette[alias])
  }

  throw new Error(`${providerLabel} response is missing required field: palette.${field}`)
}

function readOptionalPaletteColor(palette: Record<string, unknown>, providerLabel: string, field: string) {
  if (!(field in palette)) return undefined
  if (typeof palette[field] !== "string" || !String(palette[field]).trim()) {
    throw new Error(`${providerLabel} response is missing required field: palette.${field}`)
  }
  if (!isHexColor(String(palette[field]))) {
    throw new Error(`${providerLabel} response field palette.${field} must be a 6-digit hex color`)
  }
  return String(palette[field])
}

function normalizePalette(object: Record<string, unknown>, providerLabel: string): TemplateStyle {
  const rawPalette = object.palette
  if (!rawPalette || typeof rawPalette !== "object" || Array.isArray(rawPalette)) {
    return fallbackPalette(object)
  }

  const palette = rawPalette as Record<string, unknown>
  const primaryColor = readPaletteColor(palette, providerLabel, "primary_color", AI_LAB_PALETTE_FIELD_ALIASES.primary_color)
  const accentColor = readPaletteColor(palette, providerLabel, "accent_color", AI_LAB_PALETTE_FIELD_ALIASES.accent_color)
  const gridBg = readPaletteColor(palette, providerLabel, "product_area_background_color", AI_LAB_PALETTE_FIELD_ALIASES.grid_bg)
  const cardBg = readPaletteColor(palette, providerLabel, "product_card_background_color", AI_LAB_PALETTE_FIELD_ALIASES.card_bg)
  const gridBorder = readPaletteColor(palette, providerLabel, "grid_border_color", AI_LAB_PALETTE_FIELD_ALIASES.grid_border_color)
  const priceBadge = readPaletteColor(palette, providerLabel, "price_badge_color", AI_LAB_PALETTE_FIELD_ALIASES.price_badge_color)
  const discountBadge = readPaletteColor(palette, providerLabel, "discount_badge_color", AI_LAB_PALETTE_FIELD_ALIASES.discount_badge_bg)
  const footerBg = readPaletteColor(palette, providerLabel, "footer_background_color", AI_LAB_PALETTE_FIELD_ALIASES.footer_bg)
  const footerText = readPaletteColor(palette, providerLabel, "footer_text_color", AI_LAB_PALETTE_FIELD_ALIASES.footer_text_color)
  const footerAccent = readPaletteColor(palette, providerLabel, "footer_accent_color", AI_LAB_PALETTE_FIELD_ALIASES.footer_accent_color)
  const headerBg = readOptionalPaletteColor(palette, providerLabel, "header_background_color") ?? primaryColor
  const cardBackgroundAlias = readOptionalPaletteColor(palette, providerLabel, "card_background_color") ?? cardBg
  const mrpBadge = readOptionalPaletteColor(palette, providerLabel, "mrp_badge_color") ?? accentColor
  const dateBadge = readOptionalPaletteColor(palette, providerLabel, "date_badge_color") ?? accentColor

  return {
    primary_color: primaryColor,
    accent_color: accentColor,
    header_background_color: headerBg,
    grid_bg: gridBg,
    product_area_background_color: gridBg,
    card_bg: cardBg,
    product_card_background_color: cardBg,
    card_background_color: cardBackgroundAlias,
    grid_border_color: gridBorder,
    price_badge_color: priceBadge,
    discount_badge_bg: discountBadge,
    discount_badge_color: discountBadge,
    mrp_badge_color: mrpBadge,
    date_badge_color: dateBadge,
    footer_bg: footerBg,
    footer_background_color: footerBg,
    footer_text_color: footerText,
    footer_accent_color: footerAccent,
  }
}

/**
 * Validate and normalize a raw parsed model response into a CopyResult.
 * `providerLabel` only affects error text (kept accurate per provider).
 */
export function validateFlyerCopy(value: unknown, rawText: string, providerLabel = "AI"): CopyResult {
  if (!value || typeof value !== "object") {
    throw new Error(`${providerLabel} returned a non-object JSON response`)
  }
  const object = value as Record<string, unknown>

  for (const field of AI_LAB_REQUIRED_STRING_FIELDS) {
    if (typeof object[field] !== "string" || !String(object[field]).trim()) {
      throw new Error(`${providerLabel} response is missing required field: ${field}`)
    }
  }

  for (const field of AI_LAB_REQUIRED_STRING_FIELDS.filter((entry) => entry.endsWith("_color"))) {
    if (!isHexColor(String(object[field]))) {
      throw new Error(`${providerLabel} response field ${field} must be a 6-digit hex color`)
    }
  }

  if (!AI_LAB_LAYOUTS.includes(object.recommended_layout as QuickGridLayoutId)) {
    throw new Error(`${providerLabel} response recommended_layout is not supported`)
  }

  return {
    offer_headline: String(object.offer_headline),
    offer_subheadline: String(object.offer_subheadline),
    offer_date_text: String(object.offer_date_text),
    primary_color: String(object.primary_color),
    accent_color: String(object.accent_color),
    card_background_color: String(object.card_background_color),
    product_area_background: String(object.product_area_background),
    footer_background_color: String(object.footer_background_color),
    footer_text_color: String(object.footer_text_color),
    price_badge_color: String(object.price_badge_color),
    offer_badge_color: String(object.offer_badge_color),
    palette: normalizePalette(object, providerLabel),
    recommended_layout: object.recommended_layout as QuickGridLayoutId,
    _raw_gemini_text: rawText,
  }
}
