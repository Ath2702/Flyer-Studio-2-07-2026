// Maps a flat TemplateStyle palette onto the editor's FlyerZones. Pure function
// so the Colors panel can apply an auto palette through `updateZones` and so the
// mapping is unit-testable without the editor store.

import { normalizePricingSettings } from "@/lib/discount"
import { normalizeDateContainerSettings } from "@/lib/hero-date"
import { contrastRatio } from "@/lib/palette/contrast"
import type { FlyerZones, TemplateStyle } from "@/lib/types"

type ApplyPaletteToZonesOptions = {
  syncProductAreaBackground?: boolean
}

function readableText(background: string): string {
  return contrastRatio("#111827", background) >= contrastRatio("#FFFFFF", background) ? "#111827" : "#FFFFFF"
}

export function applyPaletteToZones(
  zones: FlyerZones,
  palette: TemplateStyle,
  options: ApplyPaletteToZonesOptions = {}
): FlyerZones {
  const dateBadgeBackground = palette.date_badge_color ?? palette.accent_color
  const syncProductAreaBackground = options.syncProductAreaBackground === true
  const keepManualGridBackground = zones.productGrid.productAreaBackgroundManualOverride === true
  const keepManualFooterBackground = zones.footer.footerBackgroundManualOverride === true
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
      // Default palette application preserves explicit Product Area color edits.
      // Hero-derived sync repaints stale template/grid colors so the grid and
      // footer move together after a hero image change.
      productAreaBackground:
        keepManualGridBackground
          ? zones.productGrid.productAreaBackground
          : !syncProductAreaBackground && zones.productGrid.productAreaBackgroundOverride === true
          ? zones.productGrid.productAreaBackground
          : palette.grid_bg,
      productAreaBackgroundOverride: keepManualGridBackground
        ? true
        : syncProductAreaBackground
        ? true
        : zones.productGrid.productAreaBackgroundOverride,
      productAreaBackgroundManualOverride: zones.productGrid.productAreaBackgroundManualOverride,
      // Deliberately NOT writing card background here. An auto palette controls
      // grid / footer / badge / date surfaces only; product cards stay on their
      // current background unless the user explicitly edits the card color.
      productNameBackground: palette.product_name_background_color ?? zones.productGrid.productNameBackground,
      productNameTextColor: palette.product_name_text_color ?? zones.productGrid.productNameTextColor ?? "#111827",
      priceBadgeColor: pricing.price_badge_color,
      discountBadgeBg: pricing.offer_badge_color,
    },
    footer: {
      ...zones.footer,
      backgroundColor: keepManualFooterBackground ? zones.footer.backgroundColor : palette.footer_bg,
      footerBackgroundOverride: keepManualFooterBackground ? true : syncProductAreaBackground ? true : zones.footer.footerBackgroundOverride,
      footerBackgroundManualOverride: zones.footer.footerBackgroundManualOverride,
      textColor: palette.footer_text_color,
      accentColor: palette.footer_accent_color,
    },
  }
}
