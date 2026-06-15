"use client"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { ColorField } from "@/components/editor/controls/ColorField"
import { normalizePricingSettings } from "@/lib/discount"
import { DEFAULT_PROFILE } from "@/lib/store-profile"
import { getTemplateBySlug, sampleTemplates } from "@/lib/sample-templates"
import { useEditorStore } from "@/lib/editor-store"
import type { PricingSettings } from "@/lib/types"

function normalizeColorValue(value: string) {
  return value.trim().toUpperCase()
}

export function ColorEditor() {
  const zones = useEditorStore((state) => state.zones)
  const selectedElement = useEditorStore((state) => state.selectedElement)
  const updateZones = useEditorStore((state) => state.updateZones)
  const templateZones = zones?.templateSlug ? getTemplateBySlug(zones.templateSlug)?.defaultZones ?? sampleTemplates[0].defaultZones : sampleTemplates[0].defaultZones
  const updatePricingColors = (patch: Partial<Pick<PricingSettings, "price_badge_color" | "offer_badge_color" | "mrp_badge_color">>) => {
    updateZones((oldZones) => {
      const pricing = normalizePricingSettings({
        ...oldZones.pricing_settings,
        ...patch,
      }, oldZones.productGrid)
      return {
        ...oldZones,
        pricing_settings: pricing,
        productGrid: {
          ...oldZones.productGrid,
          priceBadgeColor: pricing.price_badge_color,
          discountBadgeBg: pricing.offer_badge_color,
        },
      }
    })
  }
  const updateCardBackground = (value: string) => {
    const color = normalizeColorValue(value)
    updateZones((oldZones) => ({
      ...oldZones,
      productGrid: {
        ...oldZones.productGrid,
        cardBackground: color,
        globalCardBackground: color,
      },
    }))
  }

  if (selectedElement.type === "product") {
    return (
      <div data-editor-panel="colors" data-testid="panel-colors" className="grid gap-4 p-4">
        <header>
          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Colors</div>
          <h2 className="mt-1 text-lg font-bold">Selected product colors</h2>
        </header>
        <Card className="gap-4 rounded-lg p-4">
          <ColorField label="Price background" value={zones?.pricing_settings?.price_badge_color ?? zones?.productGrid.priceBadgeColor ?? "#dc2626"} onChange={(value) => updatePricingColors({ price_badge_color: normalizeColorValue(value) })} />
          <ColorField label="MRP background" value={zones?.pricing_settings?.mrp_badge_color ?? "#F97316"} onChange={(value) => updatePricingColors({ mrp_badge_color: normalizeColorValue(value) })} />
          <ColorField label="Badge color" value={zones?.hero.dateBadgeColor ?? "#facc15"} onChange={(value) => updateZones((oldZones) => ({ ...oldZones, hero: { ...oldZones.hero, dateBadgeColor: normalizeColorValue(value) } }))} />
          <ColorField label="Discount badge color" value={zones?.pricing_settings?.offer_badge_color ?? zones?.productGrid.discountBadgeBg ?? "#15803D"} onChange={(value) => updatePricingColors({ offer_badge_color: normalizeColorValue(value) })} />
          <ColorField
            label="Card background (applies to all)"
            value={zones?.productGrid.globalCardBackground ?? zones?.productGrid.cardBackground ?? "#ffffff"}
            onChange={updateCardBackground}
          />
        </Card>
      </div>
    )
  }

  return (
    <div data-editor-panel="colors" data-testid="panel-colors" className="grid gap-4 p-4">
      <header>
        <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Colors</div>
        <h2 className="mt-1 text-lg font-bold">Flyer color system</h2>
      </header>
      <Card className="gap-4 rounded-lg p-4">
        <ColorField label="Global text color" value={zones?.hero.textColor ?? "#ffffff"} onChange={(value) => updateZones((oldZones) => ({ ...oldZones, hero: { ...oldZones.hero, textColor: normalizeColorValue(value) } }))} />
        <ColorField label="Header background color" value={zones?.hero.dateBadgeColor ?? "#facc15"} onChange={(value) => updateZones((oldZones) => ({ ...oldZones, hero: { ...oldZones.hero, dateBadgeColor: normalizeColorValue(value) } }))} />
        <ColorField label="Product area background color" value={zones?.productGrid.productAreaBackground ?? "#f8fafc"} onChange={(value) => updateZones((oldZones) => ({ ...oldZones, productGrid: { ...oldZones.productGrid, productAreaBackground: normalizeColorValue(value) } }))} />
        <ColorField label="Product card background color" value={zones?.productGrid.globalCardBackground ?? zones?.productGrid.cardBackground ?? "#ffffff"} onChange={updateCardBackground} />
        <ColorField
          label="Card background (applies to all)"
          value={zones?.productGrid.globalCardBackground ?? zones?.productGrid.cardBackground ?? "#ffffff"}
          onChange={updateCardBackground}
        />
        <ColorField label="Grid border color" value={zones?.productGrid.gridBorderColor ?? "#EAB308"} onChange={(value) => updateZones((oldZones) => ({ ...oldZones, productGrid: { ...oldZones.productGrid, gridBorderColor: normalizeColorValue(value) } }))} />
        <ColorField label="Price badge color" value={zones?.pricing_settings?.price_badge_color ?? zones?.productGrid.priceBadgeColor ?? "#dc2626"} onChange={(value) => updatePricingColors({ price_badge_color: normalizeColorValue(value) })} />
        <ColorField label="Discount badge color" value={zones?.pricing_settings?.offer_badge_color ?? zones?.productGrid.discountBadgeBg ?? "#15803D"} onChange={(value) => updatePricingColors({ offer_badge_color: normalizeColorValue(value) })} />
        <ColorField label="MRP badge color" value={zones?.pricing_settings?.mrp_badge_color ?? "#F97316"} onChange={(value) => updatePricingColors({ mrp_badge_color: normalizeColorValue(value) })} />
        <ColorField label="Date badge color" value={zones?.hero.dateBadgeColor ?? "#facc15"} onChange={(value) => updateZones((oldZones) => ({ ...oldZones, hero: { ...oldZones.hero, dateBadgeColor: normalizeColorValue(value) } }))} />
        <ColorField label="Footer background color" value={zones?.footer.backgroundColor ?? "#111827"} onChange={(value) => updateZones((oldZones) => ({ ...oldZones, footer: { ...oldZones.footer, backgroundColor: normalizeColorValue(value) } }))} />
        <ColorField label="Footer text color" value={zones?.footer.textColor ?? "#ffffff"} onChange={(value) => updateZones((oldZones) => ({ ...oldZones, footer: { ...oldZones.footer, textColor: normalizeColorValue(value) } }))} />
        <ColorField label="Footer accent color" value={zones?.footer.accentColor ?? "#FFD700"} onChange={(value) => updateZones((oldZones) => ({ ...oldZones, footer: { ...oldZones.footer, accentColor: normalizeColorValue(value) } }))} />
        <ColorField label="Terms section background color" value={zones?.footer.backgroundColor ?? "#111827"} onChange={(value) => updateZones((oldZones) => ({ ...oldZones, footer: { ...oldZones.footer, backgroundColor: normalizeColorValue(value) } }))} />
        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => updateZones((oldZones) => {
              const pricing = normalizePricingSettings({
                ...oldZones.pricing_settings,
                price_badge_color: normalizeColorValue(DEFAULT_PROFILE.primary_color),
              }, oldZones.productGrid)
              return {
                ...oldZones,
                pricing_settings: pricing,
                hero: { ...oldZones.hero, dateBadgeColor: normalizeColorValue(DEFAULT_PROFILE.accent_color) },
                productGrid: { ...oldZones.productGrid, priceBadgeColor: pricing.price_badge_color, discountBadgeBg: pricing.offer_badge_color },
              }
            })}
          >
            Apply brand colors
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              updateZones((oldZones) => ({
                ...templateZones,
                language: oldZones.language,
                copyOverrides: oldZones.copyOverrides,
                templateSlug: oldZones.templateSlug,
                productGrid: {
                  ...templateZones.productGrid,
                  productIds: oldZones.productGrid.productIds,
                  productCount: oldZones.productGrid.productCount,
                },
              }))
            }
          >
            Reset colors
          </Button>
        </div>
      </Card>
    </div>
  )
}
