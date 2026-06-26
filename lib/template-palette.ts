import { unwrapPalette, type PaletteWrapper } from "@/lib/palette/wrapper"
import { DEFAULT_PRICE_BADGE_COLOR } from "@/lib/price-badge"
import type { TemplateStyle } from "@/lib/types"

export const DEFAULT_RETAIL_PALETTE: TemplateStyle = {
  primary_color: "#ED1648",
  accent_color: "#FFD700",
  price_badge_color: DEFAULT_PRICE_BADGE_COLOR,
  discount_badge_bg: "#15803D",
  grid_border_color: "#EAB308",
  grid_bg: "#FFF8E1",
  card_bg: "#FFFFFF",
  footer_bg: "#7A120F",
  footer_text_color: "#FFFFFF",
  footer_accent_color: "#FFD700",
}

const MANUAL_PALETTES: Record<string, TemplateStyle> = {
  "weekend-big-deals": {
    primary_color: "#B91C1C",
    accent_color: "#FFD700",
    price_badge_color: "#ED1648",
    discount_badge_bg: "#15803D",
    grid_border_color: "#EAB308",
    grid_bg: "#FFF8E1",
    card_bg: "#FFFFFF",
    footer_bg: "#7A120F",
    footer_text_color: "#FFFFFF",
    footer_accent_color: "#FFD700",
  },
  "monsoon-mega-savings": {
    primary_color: "#0EA5E9",
    accent_color: "#FACC15",
    price_badge_color: "#ED1648",
    discount_badge_bg: "#15803D",
    grid_border_color: "#A3E635",
    grid_bg: "#F0F9FF",
    card_bg: "#FFFFFF",
    footer_bg: "#14532D",
    footer_text_color: "#FFFFFF",
    footer_accent_color: "#A3E635",
  },
  "fresh-fruits-veggies-fest": {
    primary_color: "#166534",
    accent_color: "#FACC15",
    price_badge_color: "#ED1648",
    discount_badge_bg: "#15803D",
    grid_border_color: "#65A30D",
    grid_bg: "#F7FEE7",
    card_bg: "#FFFFFF",
    footer_bg: "#14532D",
    footer_text_color: "#FFFFFF",
    footer_accent_color: "#BEF264",
  },
  "dairy-breakfast-saver": {
    primary_color: "#1D4ED8",
    accent_color: "#FACC15",
    price_badge_color: "#ED1648",
    discount_badge_bg: "#15803D",
    grid_border_color: "#3B82F6",
    grid_bg: "#EFF6FF",
    card_bg: "#FFFFFF",
    footer_bg: "#0F2F66",
    footer_text_color: "#FFFFFF",
    footer_accent_color: "#FACC15",
  },
  "kitchen-essentials-stock-up": {
    primary_color: "#92400E",
    accent_color: "#FACC15",
    price_badge_color: "#ED1648",
    discount_badge_bg: "#15803D",
    grid_border_color: "#D97706",
    grid_bg: "#FFF7ED",
    card_bg: "#FFFFFF",
    footer_bg: "#431407",
    footer_text_color: "#FFFFFF",
    footer_accent_color: "#FACC15",
  },
  "household-value-days": {
    primary_color: "#1D4ED8",
    accent_color: "#FACC15",
    price_badge_color: "#ED1648",
    discount_badge_bg: "#15803D",
    grid_border_color: "#2563EB",
    grid_bg: "#EFF6FF",
    card_bg: "#FFFFFF",
    footer_bg: "#1E3A8A",
    footer_text_color: "#FFFFFF",
    footer_accent_color: "#FACC15",
  },
  "healthy-living-deals": {
    primary_color: "#166534",
    accent_color: "#84CC16",
    price_badge_color: "#ED1648",
    discount_badge_bg: "#15803D",
    grid_border_color: "#84CC16",
    grid_bg: "#F7FEE7",
    card_bg: "#FFFFFF",
    footer_bg: "#14532D",
    footer_text_color: "#FFFFFF",
    footer_accent_color: "#BEF264",
  },
}

// Accepts either a flat TemplateStyle or an Auto Palette `style_json` wrapper
// ({ palette_source, extracted_colors, palette, confidence_score, warnings })
// and always returns a complete flat palette with sane retail defaults.
export function normalizeTemplatePalette(
  value: PaletteWrapper | Partial<TemplateStyle> | Record<string, unknown> | null | undefined
): TemplateStyle {
  return {
    ...DEFAULT_RETAIL_PALETTE,
    ...unwrapPalette(value),
  }
}

export function getTemplatePalette(templateSlug?: string | null, heroImageUrl?: string | null): TemplateStyle {
  void heroImageUrl
  if (!templateSlug) return DEFAULT_RETAIL_PALETTE
  return MANUAL_PALETTES[templateSlug] ?? DEFAULT_RETAIL_PALETTE
}
