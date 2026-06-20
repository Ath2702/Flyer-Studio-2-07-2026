// Maps a flat TemplateStyle palette onto the editor's FlyerZones. Pure function
// so the Colors panel can apply an auto palette through `updateZones` and so the
// mapping is unit-testable without the editor store.

import { normalizePricingSettings } from "@/lib/discount"
import type { FlyerZones, TemplateStyle } from "@/lib/types"

export function applyPaletteToZones(zones: FlyerZones, palette: TemplateStyle): FlyerZones {
  const pricing = normalizePricingSettings(
    {
      ...zones.pricing_settings,
      price_badge_color: palette.price_badge_color,
      offer_badge_color: palette.discount_badge_bg,
    },
    zones.productGrid
  )

  return {
    ...zones,
    pricing_settings: pricing,
    hero: {
      ...zones.hero,
      dateBadgeColor: palette.accent_color,
    },
    productGrid: {
      ...zones.productGrid,
      gridBorderColor: palette.grid_border_color,
      productAreaBackground: palette.grid_bg,
      cardBackground: palette.card_bg,
      globalCardBackground: palette.card_bg,
      priceBadgeColor: pricing.price_badge_color,
      discountBadgeBg: pricing.offer_badge_color,
    },
    footer: {
      ...zones.footer,
      backgroundColor: palette.footer_bg,
      textColor: palette.footer_text_color,
      accentColor: palette.footer_accent_color,
    },
  }
}
