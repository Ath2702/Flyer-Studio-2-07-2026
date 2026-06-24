"use client"

import { useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { ColorField } from "@/components/editor/controls/ColorField"
import { normalizePricingSettings } from "@/lib/discount"
import { DEFAULT_PROFILE } from "@/lib/store-profile"
import { getTemplateBySlug, sampleTemplates } from "@/lib/sample-templates"
import { useEditorStore } from "@/lib/editor-store"
import { applyPaletteToZones } from "@/lib/palette/apply-to-zones"
import { applySafeContrast } from "@/lib/palette"
import { buildPaletteWrapper, paletteCustomFromTemplateStyle, type PaletteWrapper } from "@/lib/palette/wrapper"
import { readHeroPixels } from "@/lib/palette/hero-pixels"
import { normalizeTemplatePalette } from "@/lib/template-palette"
import { resolveFlyerSurfacePalette, type FlyerSurfacePalette } from "@/lib/flyer/palette-resolver"
import type { FlyerZones, PricingSettings, TemplateStyle } from "@/lib/types"

function paletteFromZones(zones: FlyerZones | null): TemplateStyle {
  return normalizeTemplatePalette({
    accent_color: zones?.footer.accentColor,
    price_badge_color: zones?.pricing_settings?.price_badge_color ?? zones?.productGrid.priceBadgeColor,
    discount_badge_bg: zones?.pricing_settings?.offer_badge_color ?? zones?.productGrid.discountBadgeBg,
    grid_border_color: zones?.productGrid.gridBorderColor,
    grid_bg: zones?.productGrid.productAreaBackground,
    card_bg: zones?.productGrid.globalCardBackground ?? zones?.productGrid.cardBackground,
    footer_bg: zones?.footer.backgroundColor,
    footer_text_color: zones?.footer.textColor,
    footer_accent_color: zones?.footer.accentColor,
  })
}

function normalizeColorValue(value: string) {
  return value.trim().toUpperCase()
}

function PaletteChip({
  label,
  color,
  testId,
}: {
  label: string
  color: string
  testId: string
}) {
  return (
    <div data-testid={testId} className="inline-flex items-center gap-1.5 rounded-md border border-border/70 bg-background px-2 py-1 text-[11px] font-semibold">
      <span className="size-3 rounded-sm border border-black/10" style={{ background: color }} />
      {label}
    </div>
  )
}

export function ColorEditor() {
  const zones = useEditorStore((state) => state.zones)
  const selectedElement = useEditorStore((state) => state.selectedElement)
  const updateZones = useEditorStore((state) => state.updateZones)
  const templateZones = zones?.templateSlug ? getTemplateBySlug(zones.templateSlug)?.defaultZones ?? sampleTemplates[0].defaultZones : sampleTemplates[0].defaultZones
  const surfacePalette: FlyerSurfacePalette | null = zones ? resolveFlyerSurfacePalette(zones) : null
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

  const [paletteBusy, setPaletteBusy] = useState(false)
  const [paletteWrapper, setPaletteWrapper] = useState<PaletteWrapper | null>(null)
  const [paletteVariant, setPaletteVariant] = useState(0)

  const applyPalette = (palette: TemplateStyle, styleJson?: PaletteWrapper) => {
    updateZones((oldZones) => ({
      ...applyPaletteToZones(oldZones, palette),
      ...(styleJson ? { style_json: styleJson } : {}),
    }))
  }

  const generateFromHero = async (variant: number) => {
    const heroSrc = zones?.hero.backgroundImage
    if (!heroSrc) {
      toast.error("Add a hero image first to generate a palette.")
      return
    }
    setPaletteBusy(true)
    try {
      const pixels = await readHeroPixels(heroSrc)
      if (!pixels) {
        toast.error("Could not read the hero image (it may block cross-origin access).")
        return
      }
      const response = await fetch("/api/templates/palette-from-hero", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pixels, variant }),
      })
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null
        toast.error(data?.error ?? "Could not generate palette")
        return
      }
      const { wrapper } = (await response.json()) as { wrapper: PaletteWrapper }
      setPaletteWrapper(wrapper)
      setPaletteVariant(variant)
      applyPalette(wrapper.palette, wrapper)
      const confidence = Math.round((wrapper.confidence_score ?? 0) * 100)
      toast.success(`Palette generated (${confidence}% confidence)`)
    } catch {
      toast.error("Could not generate palette")
    } finally {
      setPaletteBusy(false)
    }
  }

  const useSafeContrast = () => {
    const base = paletteWrapper?.palette ?? paletteFromZones(zones)
    const { palette, adjusted } = applySafeContrast(base)
    const nextWrapper = paletteWrapper
      ? { ...paletteWrapper, palette, palette_custom: paletteCustomFromTemplateStyle(palette) }
      : undefined
    applyPalette(palette, nextWrapper)
    if (nextWrapper) setPaletteWrapper(nextWrapper)
    toast.success(adjusted.length ? `Fixed contrast on ${adjusted.length} color(s)` : "Colors already pass contrast")
  }

  const saveAsTemplateDefault = async () => {
    const slug = zones?.templateSlug
    if (!slug) {
      toast.error("This flyer has no template to save a default for.")
      return
    }
    const wrapper: PaletteWrapper = paletteWrapper ?? buildPaletteWrapper({
      palette: paletteFromZones(zones),
      source: "manual",
      confidence_score: 0,
      warnings: [],
    })
    setPaletteBusy(true)
    try {
      const response = await fetch("/api/templates/palette-from-hero", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "save_default", templateSlug: slug, wrapper }),
      })
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null
        toast.error(data?.error ?? "Could not save template default")
        return
      }
      toast.success("Saved as template default")
    } catch {
      toast.error("Could not save template default")
    } finally {
      setPaletteBusy(false)
    }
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
      <Card data-testid="auto-palette-panel" className="gap-3 rounded-lg p-4">
        <div className="text-sm font-semibold">Auto Palette</div>
        <p className="text-xs text-muted-foreground -mt-1">
          Build a flyer palette from your hero image, then fine-tune below.
        </p>
        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            data-testid="palette-generate"
            disabled={paletteBusy}
            onClick={() => void generateFromHero(0)}
          >
            Generate palette from hero
          </Button>
          <Button
            type="button"
            variant="outline"
            data-testid="palette-regenerate"
            disabled={paletteBusy}
            onClick={() => void generateFromHero(paletteVariant + 1)}
          >
            Regenerate
          </Button>
          <Button
            type="button"
            variant="outline"
            data-testid="palette-safe-contrast"
            disabled={paletteBusy}
            onClick={useSafeContrast}
          >
            Use safe contrast
          </Button>
          <Button
            type="button"
            variant="outline"
            data-testid="palette-save-default"
            disabled={paletteBusy}
            onClick={() => void saveAsTemplateDefault()}
          >
            Save as template default
          </Button>
        </div>
        {surfacePalette ? (
          <div className="flex flex-wrap gap-2">
            <PaletteChip testId="palette-chip-grid" label="Grid" color={surfacePalette.gridBackground} />
            <PaletteChip testId="palette-chip-footer" label="Footer" color={surfacePalette.footerBackground} />
            <PaletteChip testId="palette-chip-price-badge" label="Price badge" color={surfacePalette.priceBadgeBackground} />
            <PaletteChip testId="palette-chip-date-badge" label="Date badge" color={surfacePalette.dateBadgeBackground} />
          </div>
        ) : null}
        {paletteWrapper ? (
          <div data-testid="palette-meta" className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span>Source: {paletteWrapper.palette_source}</span>
            <span>·</span>
            <span>Confidence: {Math.round((paletteWrapper.confidence_score ?? 0) * 100)}%</span>
            {paletteWrapper.warnings.length > 0 ? <span>· {paletteWrapper.warnings.join(", ")}</span> : null}
          </div>
        ) : null}
      </Card>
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
