// Maps a flat TemplateStyle palette onto the editor's FlyerZones. Pure function
// so the Colors panel can apply an auto palette through `updateZones` and so the
// mapping is unit-testable without the editor store.

import { normalizePricingSettings } from "@/lib/discount"
import { normalizeDateContainerSettings } from "@/lib/hero-date"
import { contrastRatio } from "@/lib/palette/contrast"
import type { FlyerZones, TemplateStyle } from "@/lib/types"

function readableText(background: string): string {
  return contrastRatio("#111827", background) >= contrastRatio("#FFFFFF", background) ? "#111827" : "#FFFFFF"
}

export function applyPaletteToZones(zones: FlyerZones, palette: TemplateStyle): FlyerZones {
  const dateBadgeBackground = palette.date_badge_color ?? palette.accent_color
  const dateContainer = normalizeDateContainerSettings(zones.hero.date_container, zones.hero)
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
      dateBadgeColor: dateBadgeBackground,
      date_container: {
        ...dateContainer,
        background_color: dateBadgeBackground,
        text_color: readableText(dateBadgeBackground),
      },
    },
    productGrid: {
      ...zones.productGrid,
      gridBorderColor: palette.grid_border_color,
      // A manual Product Area background override must win — and keep winning
      // across hero swaps / palette regenerations. Only repaint the grid surface
      // from the auto palette when the user has NOT explicitly chosen a product
      // area colour. (Footer/card logic is intentionally left untouched.)
      productAreaBackground:
        zones.productGrid.productAreaBackgroundOverride === true
          ? zones.productGrid.productAreaBackground
          : palette.grid_bg,
      // Deliberately NOT writing card background here. An auto palette controls
      // grid / footer / badge / date surfaces only — product cards stay on their
      // current (white/off-white default) background unless the user explicitly
      // edits the card colour in the Colors module. This prevents an auto palette
      // from silently tinting every card pista/green.
      productNameBackground: palette.product_name_background_color ?? zones.productGrid.productNameBackground,
      productNameTextColor: palette.product_name_text_color ?? zones.productGrid.productNameTextColor ?? "#111827",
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
