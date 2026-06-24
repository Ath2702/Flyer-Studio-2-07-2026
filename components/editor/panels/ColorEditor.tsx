"use client"

import { Button } from "@/components/ui/button"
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
      <div data-editor-panel="colors" data-testid="panel-colors" className="grid gap-6 p-5">
        <header>
          <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500">Colors</div>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-zinc-900 dark:text-white">Selected product colors</h2>
        </header>
        <div className="grid gap-4 rounded-xl bg-gradient-to-b from-white to-slate-50/80 p-5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:from-white/[0.02] dark:to-white/[0.02] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] dark:ring-white/[0.05]">
          <ColorField label="Price background" value={zones?.pricing_settings?.price_badge_color ?? zones?.productGrid.priceBadgeColor ?? "#dc2626"} onChange={(value) => updatePricingColors({ price_badge_color: normalizeColorValue(value) })} />
          <ColorField label="MRP background" value={zones?.pricing_settings?.mrp_badge_color ?? "#F97316"} onChange={(value) => updatePricingColors({ mrp_badge_color: normalizeColorValue(value) })} />
          <ColorField label="Badge color" value={zones?.hero.dateBadgeColor ?? "#facc15"} onChange={(value) => updateZones((oldZones) => ({ ...oldZones, hero: { ...oldZones.hero, dateBadgeColor: normalizeColorValue(value) } }))} />
          <ColorField label="Discount badge color" value={zones?.pricing_settings?.offer_badge_color ?? zones?.productGrid.discountBadgeBg ?? "#15803D"} onChange={(value) => updatePricingColors({ offer_badge_color: normalizeColorValue(value) })} />
          <ColorField
            label="Card background (applies to all)"
            value={zones?.productGrid.globalCardBackground ?? zones?.productGrid.cardBackground ?? "#ffffff"}
            onChange={updateCardBackground}
          />
        </div>
      </div>
    )
  }

  return (
    <div data-editor-panel="colors" data-testid="panel-colors" className="grid gap-6 p-5">
      <header>
        <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500">Colors</div>
        <h2 className="mt-1 text-xl font-bold tracking-tight text-zinc-900 dark:text-white">Flyer color system</h2>
      </header>
      <div className="grid gap-5">
        <section className="grid gap-4 rounded-xl bg-gradient-to-b from-white to-slate-50/80 p-5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:from-white/[0.02] dark:to-white/[0.02] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] dark:ring-white/[0.05]">
          <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500">Global & Theme</h3>
          <div className="grid gap-3">
            <ColorField label="Global text color" value={zones?.hero.textColor ?? "#ffffff"} onChange={(value) => updateZones((oldZones) => ({ ...oldZones, hero: { ...oldZones.hero, textColor: normalizeColorValue(value) } }))} />
            <ColorField label="Header / Date badge" value={zones?.hero.dateBadgeColor ?? "#facc15"} onChange={(value) => updateZones((oldZones) => ({ ...oldZones, hero: { ...oldZones.hero, dateBadgeColor: normalizeColorValue(value) } }))} />
          </div>
        </section>

        <section className="grid gap-4 rounded-xl bg-gradient-to-b from-white to-slate-50/80 p-5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:from-white/[0.02] dark:to-white/[0.02] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] dark:ring-white/[0.05]">
          <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500">Products Grid</h3>
          <div className="grid gap-3">
            <ColorField label="Area background" value={zones?.productGrid.productAreaBackground ?? "#f8fafc"} onChange={(value) => updateZones((oldZones) => ({ ...oldZones, productGrid: { ...oldZones.productGrid, productAreaBackground: normalizeColorValue(value) } }))} />
            <ColorField label="Card background" value={zones?.productGrid.globalCardBackground ?? zones?.productGrid.cardBackground ?? "#ffffff"} onChange={updateCardBackground} />
            <ColorField label="Grid border" value={zones?.productGrid.gridBorderColor ?? "#EAB308"} onChange={(value) => updateZones((oldZones) => ({ ...oldZones, productGrid: { ...oldZones.productGrid, gridBorderColor: normalizeColorValue(value) } }))} />
          </div>
        </section>

        <section className="grid gap-4 rounded-xl bg-gradient-to-b from-white to-slate-50/80 p-5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:from-white/[0.02] dark:to-white/[0.02] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] dark:ring-white/[0.05]">
          <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500">Pricing Badges</h3>
          <div className="grid gap-3">
            <ColorField label="Price tag" value={zones?.pricing_settings?.price_badge_color ?? zones?.productGrid.priceBadgeColor ?? "#dc2626"} onChange={(value) => updatePricingColors({ price_badge_color: normalizeColorValue(value) })} />
            <ColorField label="Discount badge" value={zones?.pricing_settings?.offer_badge_color ?? zones?.productGrid.discountBadgeBg ?? "#15803D"} onChange={(value) => updatePricingColors({ offer_badge_color: normalizeColorValue(value) })} />
            <ColorField label="MRP tag" value={zones?.pricing_settings?.mrp_badge_color ?? "#F97316"} onChange={(value) => updatePricingColors({ mrp_badge_color: normalizeColorValue(value) })} />
          </div>
        </section>

        <section className="grid gap-4 rounded-xl bg-gradient-to-b from-white to-slate-50/80 p-5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:from-white/[0.02] dark:to-white/[0.02] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] dark:ring-white/[0.05]">
          <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500">Footer & Terms</h3>
          <div className="grid gap-3">
            <ColorField label="Background" value={zones?.footer.backgroundColor ?? "#111827"} onChange={(value) => updateZones((oldZones) => ({ ...oldZones, footer: { ...oldZones.footer, backgroundColor: normalizeColorValue(value) } }))} />
            <ColorField label="Text color" value={zones?.footer.textColor ?? "#ffffff"} onChange={(value) => updateZones((oldZones) => ({ ...oldZones, footer: { ...oldZones.footer, textColor: normalizeColorValue(value) } }))} />
            <ColorField label="Accent color" value={zones?.footer.accentColor ?? "#FFD700"} onChange={(value) => updateZones((oldZones) => ({ ...oldZones, footer: { ...oldZones.footer, accentColor: normalizeColorValue(value) } }))} />
          </div>
        </section>

        <div className="grid grid-cols-2 gap-3 mt-1">
          <Button
            type="button"
            variant="ghost"
            className="rounded-lg border border-slate-200/60 bg-white font-medium text-slate-600 transition-all hover:bg-slate-50 hover:text-slate-900 shadow-sm hover:shadow-md dark:border-0 dark:bg-white/[0.02] dark:text-zinc-300 dark:hover:bg-white/[0.05] dark:hover:text-white"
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
            variant="ghost"
            className="rounded-lg border border-slate-200/60 bg-white font-medium text-slate-600 transition-all hover:bg-slate-50 hover:text-slate-900 shadow-sm hover:shadow-md dark:border-0 dark:bg-white/[0.02] dark:text-zinc-300 dark:hover:bg-white/[0.05] dark:hover:text-white"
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
      </div>
    </div>
  )
}
