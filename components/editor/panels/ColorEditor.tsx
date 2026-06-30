"use client"

import { useState } from "react"
import { MousePointerClick, Palette, Paintbrush, RotateCcw, Sparkles, Tag, Type as TypeIcon } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { ColorField } from "@/components/editor/controls/ColorField"
import { PanelAccentLabel } from "@/components/editor/controls/PanelAccentLabel"
import { Toggle } from "@/components/editor/controls/Toggle"
import { normalizePricingSettings } from "@/lib/discount"
import { DEFAULT_PROFILE } from "@/lib/store-profile"
import { DEFAULT_PRICE_BADGE_COLOR } from "@/lib/price-badge"
import { getTemplateBySlug, sampleTemplates } from "@/lib/sample-templates"
import { useEditorStore } from "@/lib/editor-store"
import { applyPaletteToZones } from "@/lib/palette/apply-to-zones"
import { applySafeContrast } from "@/lib/palette"
import { buildPaletteWrapper, paletteCustomFromTemplateStyle, type PaletteWrapper } from "@/lib/palette/wrapper"
import { readHeroPixels } from "@/lib/palette/hero-pixels"
import { normalizeTemplatePalette } from "@/lib/template-palette"
import { heroPaletteImageHash } from "@/lib/flyer/palette-extraction"
import { resolveFlyerSurfacePalette, type FlyerSurfacePalette } from "@/lib/flyer/palette-resolver"
import type { FlyerZones, PricingSettings, TemplateStyle } from "@/lib/types"

type PricingColorPatch = Partial<Pick<PricingSettings, "price_badge_color" | "price_text_color" | "offer_badge_color" | "mrp_badge_color">>

function shouldUseServerExtractionFirst() {
  if (typeof navigator === "undefined") return false
  return navigator.maxTouchPoints > 0 || (typeof window !== "undefined" && window.matchMedia?.("(hover: none)").matches)
}

function paletteFromZones(zones: FlyerZones | null): TemplateStyle {
  const surfacePalette = zones ? resolveFlyerSurfacePalette(zones) : null
  return normalizeTemplatePalette({
    accent_color: zones?.footer.accentColor,
    price_badge_color: zones?.pricing_settings?.price_badge_color ?? zones?.productGrid.priceBadgeColor,
    discount_badge_bg: zones?.pricing_settings?.offer_badge_color ?? zones?.productGrid.discountBadgeBg,
    grid_border_color: surfacePalette?.gridBorder,
    grid_bg: zones?.productGrid.productAreaBackground,
    card_bg: zones?.productGrid.globalCardBackground ?? zones?.productGrid.cardBackground,
    product_name_background_color: zones?.productGrid.productNameBackground,
    product_name_text_color: zones?.productGrid.productNameTextColor,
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
  const isColorEditing = useEditorStore((state) => state.isColorEditing)
  const products = useEditorStore((state) => state.products)
  const productStates = useEditorStore((state) => state.productStates)
  const setColorEditing = useEditorStore((state) => state.setColorEditing)
  const setProductStates = useEditorStore((state) => state.setProductStates)
  const updateZones = useEditorStore((state) => state.updateZones)
  const updateZonesPreview = useEditorStore((state) => state.updateZonesPreview)
  const templateZones = zones?.templateSlug ? getTemplateBySlug(zones.templateSlug)?.defaultZones ?? sampleTemplates[0].defaultZones : sampleTemplates[0].defaultZones
  const surfacePalette: FlyerSurfacePalette | null = zones ? resolveFlyerSurfacePalette(zones) : null
  const hasLoadedProducts = Boolean(products.length && zones?.productGrid.productIds.some(Boolean))
  const updatePricingColors = (patch: PricingColorPatch) => {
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
  const previewPricingColors = (patch: PricingColorPatch) => {
    updateZonesPreview((oldZones) => {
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
  const applyCardBackground = (value: string) => {
    const color = normalizeColorValue(value)
    return (oldZones: FlyerZones) => ({
      ...oldZones,
      productGrid: {
        ...oldZones.productGrid,
        cardBackground: color,
        globalCardBackground: color,
      },
    })
  }
  const updateCardBackground = (value: string) => updateZones(applyCardBackground(value))
  const previewCardBackground = (value: string) => updateZonesPreview(applyCardBackground(value))
  const applyProductAreaBackground = (value: string) => {
    const color = normalizeColorValue(value)
    return (oldZones: FlyerZones) => ({
      ...oldZones,
      productGrid: {
        ...oldZones.productGrid,
        productAreaBackground: color,
        productAreaBackgroundOverride: true,
        productAreaBackgroundManualOverride: true,
      },
    })
  }
  const updateProductAreaBackground = (value: string) => updateZones(applyProductAreaBackground(value))
  const previewProductAreaBackground = (value: string) => updateZonesPreview(applyProductAreaBackground(value))
  const applyProductNameBackground = (value: string) => {
    const color = normalizeColorValue(value)
    return (oldZones: FlyerZones) => ({
      ...oldZones,
      productGrid: {
        ...oldZones.productGrid,
        productNameBackground: color,
      },
    })
  }
  const updateProductNameBackground = (value: string) => updateZones(applyProductNameBackground(value))
  const previewProductNameBackground = (value: string) => updateZonesPreview(applyProductNameBackground(value))
  const updateProductNameTextColor = (value: string) =>
    updateZones((oldZones) => ({
      ...oldZones,
      productGrid: {
        ...oldZones.productGrid,
        productNameTextColor: normalizeColorValue(value),
      },
    }))
  const previewProductNameTextColor = (value: string) =>
    updateZonesPreview((oldZones) => ({
      ...oldZones,
      productGrid: {
        ...oldZones.productGrid,
        productNameTextColor: normalizeColorValue(value),
      },
    }))

  const [paletteBusy, setPaletteBusy] = useState(false)
  const [paletteWrapper, setPaletteWrapper] = useState<PaletteWrapper | null>(null)
  const [paletteVariant, setPaletteVariant] = useState(0)

  const applyPalette = (palette: TemplateStyle, styleJson?: PaletteWrapper, options?: { syncProductAreaBackground?: boolean }) => {
    updateZones((oldZones) => ({
      ...applyPaletteToZones(oldZones, palette, options),
      ...(styleJson ? { style_json: styleJson } : {}),
    }))
  }

  const generateFromHero = async (variant: number, footerSource?: "dominant" | "secondary" | "classic") => {
    const heroSrc = zones?.hero.backgroundImage
    if (!heroSrc) {
      toast.error("Add a hero image first to generate a palette.")
      return
    }
    setPaletteBusy(true)
    try {
      const pixels = shouldUseServerExtractionFirst() ? null : await readHeroPixels(heroSrc).catch(() => null)
      const response = await fetch("/api/templates/palette-from-hero", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(pixels ? { pixels } : { imageUrl: heroSrc }),
          imageHash: heroPaletteImageHash(heroSrc),
          variant,
          ...(footerSource ? { footerSource } : {}),
        }),
      })
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null
        toast.error(data?.error ?? "Could not generate palette")
        return
      }
      const { wrapper } = (await response.json()) as { wrapper: PaletteWrapper }
      setPaletteWrapper(wrapper)
      setPaletteVariant(variant)
      applyPalette(wrapper.palette, wrapper, { syncProductAreaBackground: true })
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

  // ---- Section 5 reset actions (deterministic, never silently tint) ----
  const resetProductAreaBackgroundToPalette = () =>
    updateZones((oldZones) => {
      const baselineZones: FlyerZones = {
        ...oldZones,
        productGrid: {
          ...oldZones.productGrid,
          productAreaBackground: templateZones.productGrid.productAreaBackground,
          productAreaBackgroundOverride: false,
          productAreaBackgroundManualOverride: false,
          gridBorderColor: templateZones.productGrid.gridBorderColor,
        },
      }
      const palette = resolveFlyerSurfacePalette(baselineZones)
      return {
        ...oldZones,
        productGrid: {
          ...oldZones.productGrid,
          productAreaBackground: palette.gridBackground,
          productAreaBackgroundOverride: false,
          productAreaBackgroundManualOverride: false,
          gridBorderColor: palette.gridBorder,
        },
      }
    })

  const resetCardBackgroundsToWhite = () => {
    updateZones((oldZones) => ({
      ...oldZones,
      productGrid: { ...oldZones.productGrid, cardBackground: "#FFFFFF", globalCardBackground: "#FFFFFF" },
    }))
    if (productStates.some((state) => state.card_background_color != null || state.card_background_color_override)) {
      setProductStates(
        productStates.map((state) => ({ ...state, card_background_color: undefined, card_background_color_override: false }))
      )
    }
  }

  const resetProductNameBackgrounds = () =>
    updateZones((oldZones) => ({
      ...oldZones,
      productGrid: { ...oldZones.productGrid, productNameBackground: undefined },
    }))

  const resetAllColorOverrides = () => {
    updateZones((oldZones) => ({
      ...templateZones,
      language: oldZones.language,
      copyOverrides: oldZones.copyOverrides,
      templateSlug: oldZones.templateSlug,
      style_json: undefined,
      productGrid: {
        ...templateZones.productGrid,
        productIds: oldZones.productGrid.productIds,
        productCount: oldZones.productGrid.productCount,
        productAreaBackgroundOverride: false,
        productAreaBackgroundManualOverride: false,
        cardBackground: "#FFFFFF",
        globalCardBackground: "#FFFFFF",
        productNameBackground: undefined,
        productNameTextColor: "#111827",
      },
    }))
    setPaletteWrapper(null)
    if (
      productStates.some(
        (state) =>
          state.card_background_color != null ||
          state.card_background_color_override ||
          state.use_global_pricing === false ||
          state.per_product_colors
      )
    ) {
      setProductStates(
        productStates.map((state) => ({
          ...state,
          card_background_color: undefined,
          card_background_color_override: false,
          per_product_colors: undefined,
          use_global_pricing: undefined,
        }))
      )
    }
  }

  const resetSelectedProductColors = () => {
    if (selectedElement.type !== "product") return
    const productId = selectedElement.productId
    setProductStates(
      productStates.map((state) =>
        state.productId === productId
          ? {
              ...state,
              card_background_color: undefined,
              card_background_color_override: false,
              card_transparent: undefined,
              per_product_colors: undefined,
              use_global_pricing: undefined,
            }
          : state
      )
    )
  }

  const selectedProductColorsSection = selectedElement.type === "product" ? (
    <Card data-testid="selected-product-colors" className="gap-4 rounded-lg p-4">
      <PanelAccentLabel icon={Palette} testId="selected-product-colors-title">Selected product colors</PanelAccentLabel>
      <ColorField label="Price background" value={zones?.pricing_settings?.price_badge_color ?? zones?.productGrid.priceBadgeColor ?? DEFAULT_PRICE_BADGE_COLOR} onPreview={(value) => previewPricingColors({ price_badge_color: normalizeColorValue(value) })} onChange={(value) => updatePricingColors({ price_badge_color: normalizeColorValue(value) })} />
      <ColorField label="Sale price text color" value={zones?.pricing_settings?.price_text_color ?? surfacePalette?.priceBadgeText ?? "#ffffff"} onPreview={(value) => previewPricingColors({ price_text_color: normalizeColorValue(value) })} onChange={(value) => updatePricingColors({ price_text_color: normalizeColorValue(value) })} />
      <ColorField label="MRP background" value={zones?.pricing_settings?.mrp_badge_color ?? "#F97316"} onPreview={(value) => previewPricingColors({ mrp_badge_color: normalizeColorValue(value) })} onChange={(value) => updatePricingColors({ mrp_badge_color: normalizeColorValue(value) })} />
      <ColorField label="Discount badge color" value={zones?.pricing_settings?.offer_badge_color ?? zones?.productGrid.discountBadgeBg ?? "#15803D"} onPreview={(value) => previewPricingColors({ offer_badge_color: normalizeColorValue(value) })} onChange={(value) => updatePricingColors({ offer_badge_color: normalizeColorValue(value) })} />
      <ColorField
        label="Product card background color"
        value={zones?.productGrid.globalCardBackground ?? zones?.productGrid.cardBackground ?? "#ffffff"}
        description="Changes the full background of every product card."
        onPreview={previewCardBackground}
        onChange={updateCardBackground}
      />
      <ColorField
        label="Product name background color"
        value={zones?.productGrid.productNameBackground ?? "#ffffff"}
        description={hasLoadedProducts ? "Changes only the background behind product names." : "Load a basket to preview product name background."}
        disabled={!hasLoadedProducts}
        onPreview={previewProductNameBackground}
        onChange={updateProductNameBackground}
      />
      <Button type="button" variant="outline" size="sm" data-testid="reset-selected-product-colors" onClick={resetSelectedProductColors}>
        Reset selected product colors
      </Button>
    </Card>
  ) : null

  return (
    <div data-editor-panel="colors" data-testid="panel-colors" className="grid gap-4 p-4">
      <header>
        <PanelAccentLabel icon={Palette} testId="colors-panel-title">Colors</PanelAccentLabel>
        <h2 className="mt-1 text-lg font-bold">Flyer color system</h2>
      </header>
      <Card data-testid="color-edit-mode-section" className="gap-3 rounded-lg p-4">
        <PanelAccentLabel icon={MousePointerClick} testId="color-edit-mode-title">Color editor</PanelAccentLabel>
        <Toggle
          label="Color editor"
          description="Turn on, then click flyer parts on the canvas while this Colors panel stays open."
          checked={isColorEditing}
          onChange={setColorEditing}
        />
      </Card>
      {selectedProductColorsSection}
      <Card data-testid="auto-palette-panel" className="gap-3 rounded-lg p-4">
        <PanelAccentLabel icon={Sparkles} testId="auto-palette-title" uppercase={false} className="text-sm">
          Auto Palette
        </PanelAccentLabel>
        <p className="text-xs text-muted-foreground -mt-1">
          Build a flyer palette from your hero image, then fine-tune below.
        </p>
        {/* Wrapping button grid: min-w-0 + whitespace-normal keep the long labels from
            overlapping or overflowing on a 360–420px right panel. */}
        <div data-testid="auto-palette-actions" className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            data-testid="palette-generate"
            disabled={paletteBusy}
            onClick={() => void generateFromHero(0)}
            className="h-auto min-h-9 w-full min-w-0 whitespace-normal px-2 py-2 text-center text-xs leading-tight"
          >
            Generate palette from hero
          </Button>
          <Button
            type="button"
            variant="outline"
            data-testid="palette-regenerate"
            disabled={paletteBusy}
            onClick={() => void generateFromHero(paletteVariant + 1)}
            className="h-auto min-h-9 w-full min-w-0 whitespace-normal px-2 py-2 text-center text-xs leading-tight"
          >
            Regenerate
          </Button>
          <Button
            type="button"
            variant="outline"
            data-testid="palette-refresh-hero"
            disabled={paletteBusy}
            onClick={() => void generateFromHero(0)}
            className="h-auto min-h-9 w-full min-w-0 whitespace-normal px-2 py-2 text-center text-xs leading-tight"
          >
            Refresh palette from hero
          </Button>
          <Button
            type="button"
            variant="outline"
            data-testid="palette-safe-contrast"
            disabled={paletteBusy}
            onClick={useSafeContrast}
            className="h-auto min-h-9 w-full min-w-0 whitespace-normal px-2 py-2 text-center text-xs leading-tight"
          >
            Use safe contrast
          </Button>
          <Button
            type="button"
            variant="outline"
            data-testid="palette-save-default"
            disabled={paletteBusy}
            onClick={() => void saveAsTemplateDefault()}
            className="h-auto min-h-9 w-full min-w-0 whitespace-normal px-2 py-2 text-center text-xs leading-tight"
          >
            Save as template default
          </Button>
        </div>
        {/* Footer-style suggestions from the SAME hero — one tap applies colours
            only (products/basket untouched). A backup when the auto pick is off. */}
        <div className="grid gap-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Suggested footer styles</div>
          <div data-testid="palette-suggestions" className="grid grid-cols-3 gap-2">
            {([
              { source: "dominant", label: "Hero color", hint: "Footer = main hero colour" },
              { source: "secondary", label: "Secondary", hint: "Footer = accent / 2nd colour" },
              { source: "classic", label: "Classic dark", hint: "Safe deep-slate footer" },
            ] as const).map((option) => (
              <button
                key={option.source}
                type="button"
                data-testid={`palette-suggestion-${option.source}`}
                title={option.hint}
                disabled={paletteBusy}
                onClick={() => void generateFromHero(0, option.source)}
                className="grid gap-1 rounded-lg border border-border bg-background p-2 text-left transition hover:border-[#ED1648] hover:bg-[#FFF5F8] disabled:opacity-50"
              >
                <span className="text-[11px] font-bold leading-tight text-[#2D3340] dark:text-zinc-100">{option.label}</span>
                <span className="text-[10px] leading-tight text-muted-foreground">{option.hint}</span>
              </button>
            ))}
          </div>
        </div>
        {surfacePalette ? (
          <div className="flex flex-wrap gap-2">
            <PaletteChip testId="palette-chip-grid" label="Grid" color={surfacePalette.gridBackground} />
            <PaletteChip testId="palette-chip-footer" label="Footer" color={surfacePalette.footerBackground} />
            <PaletteChip testId="palette-chip-price-badge" label="Price badge" color={surfacePalette.priceBadgeBackground} />
            <PaletteChip testId="palette-chip-date-badge" label="Date badge" color={surfacePalette.dateBadgeBackground} />
            <PaletteChip testId="palette-chip-card" label="Card" color={surfacePalette.cardBackground} />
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
      {/* Section 2: Flyer Palette — global flyer / template surface colors */}
      <Card data-testid="flyer-palette-section" className="gap-4 rounded-lg p-4">
        <PanelAccentLabel icon={Paintbrush} testId="flyer-palette-title">Flyer palette</PanelAccentLabel>
        <ColorField label="Footer background color" value={zones?.footer.backgroundColor ?? "#111827"} onPreview={(value) => updateZonesPreview((oldZones) => ({ ...oldZones, footer: { ...oldZones.footer, backgroundColor: normalizeColorValue(value), footerBackgroundOverride: true, footerBackgroundManualOverride: true } }))} onChange={(value) => updateZones((oldZones) => ({ ...oldZones, footer: { ...oldZones.footer, backgroundColor: normalizeColorValue(value), footerBackgroundOverride: true, footerBackgroundManualOverride: true } }))} />
        <ColorField label="Grid color" value={zones?.productGrid.productAreaBackground ?? "#f8fafc"} onPreview={previewProductAreaBackground} onChange={updateProductAreaBackground} />
        <ColorField label="Product card background color" value={zones?.productGrid.globalCardBackground ?? zones?.productGrid.cardBackground ?? "#ffffff"} description="Changes the full background of every product card." onPreview={previewCardBackground} onChange={updateCardBackground} />
        <ColorField label="Footer text color" value={zones?.footer.textColor ?? "#ffffff"} onPreview={(value) => updateZonesPreview((oldZones) => ({ ...oldZones, footer: { ...oldZones.footer, textColor: normalizeColorValue(value), footerTextColorOverride: true } }))} onChange={(value) => updateZones((oldZones) => ({ ...oldZones, footer: { ...oldZones.footer, textColor: normalizeColorValue(value), footerTextColorOverride: true } }))} />
        <ColorField label="Footer accent color" value={zones?.footer.accentColor ?? "#FFD700"} onPreview={(value) => updateZonesPreview((oldZones) => ({ ...oldZones, footer: { ...oldZones.footer, accentColor: normalizeColorValue(value), footerAccentColorOverride: true } }))} onChange={(value) => updateZones((oldZones) => ({ ...oldZones, footer: { ...oldZones.footer, accentColor: normalizeColorValue(value), footerAccentColorOverride: true } }))} />
        <ColorField label="Date badge color" value={zones?.hero.dateBadgeColor ?? "#facc15"} onPreview={(value) => updateZonesPreview((oldZones) => ({ ...oldZones, hero: { ...oldZones.hero, dateBadgeColor: normalizeColorValue(value) } }))} onChange={(value) => updateZones((oldZones) => ({ ...oldZones, hero: { ...oldZones.hero, dateBadgeColor: normalizeColorValue(value) } }))} />
        <ColorField label="Global text color" value={zones?.hero.textColor ?? "#ffffff"} onPreview={(value) => updateZonesPreview((oldZones) => ({ ...oldZones, hero: { ...oldZones.hero, textColor: normalizeColorValue(value) } }))} onChange={(value) => updateZones((oldZones) => ({ ...oldZones, hero: { ...oldZones.hero, textColor: normalizeColorValue(value) } }))} />
      </Card>

      {/* Section 3: Product Text Colors */}
      <Card data-testid="product-text-colors-section" className="gap-4 rounded-lg p-4">
        <PanelAccentLabel icon={TypeIcon} testId="product-text-colors-title">Product text colors</PanelAccentLabel>
        <ColorField
          label="Product name text color"
          value={zones?.productGrid.productNameTextColor ?? surfacePalette?.productNameTextColor ?? "#111827"}
          disabled={!hasLoadedProducts}
          description={hasLoadedProducts ? undefined : "Load a basket to preview product name text color."}
          onPreview={previewProductNameTextColor}
          onChange={updateProductNameTextColor}
        />
        <ColorField
          label="Product name background color"
          value={zones?.productGrid.productNameBackground ?? surfacePalette?.productNameBackground ?? "#ffffff"}
          disabled={!hasLoadedProducts}
          description={hasLoadedProducts ? "Changes only the background behind product names." : "Load a basket to preview product name background."}
          onPreview={previewProductNameBackground}
          onChange={updateProductNameBackground}
        />
      </Card>

      {/* Section 4: Price & Badge Colors */}
      <Card data-testid="price-badge-colors-section" className="gap-4 rounded-lg p-4">
        <PanelAccentLabel icon={Tag} testId="price-badge-colors-title">Price &amp; badge colors</PanelAccentLabel>
        <ColorField label="Price badge color" value={zones?.pricing_settings?.price_badge_color ?? zones?.productGrid.priceBadgeColor ?? DEFAULT_PRICE_BADGE_COLOR} onPreview={(value) => previewPricingColors({ price_badge_color: normalizeColorValue(value) })} onChange={(value) => updatePricingColors({ price_badge_color: normalizeColorValue(value) })} />
        <ColorField label="Sale price text color" value={zones?.pricing_settings?.price_text_color ?? surfacePalette?.priceBadgeText ?? "#ffffff"} onPreview={(value) => previewPricingColors({ price_text_color: normalizeColorValue(value) })} onChange={(value) => updatePricingColors({ price_text_color: normalizeColorValue(value) })} />
        <ColorField label="MRP badge color" value={zones?.pricing_settings?.mrp_badge_color ?? "#F97316"} onPreview={(value) => previewPricingColors({ mrp_badge_color: normalizeColorValue(value) })} onChange={(value) => updatePricingColors({ mrp_badge_color: normalizeColorValue(value) })} />
        <ColorField label="Discount badge color" value={zones?.pricing_settings?.offer_badge_color ?? zones?.productGrid.discountBadgeBg ?? "#15803D"} onPreview={(value) => previewPricingColors({ offer_badge_color: normalizeColorValue(value) })} onChange={(value) => updatePricingColors({ offer_badge_color: normalizeColorValue(value) })} />
      </Card>

      {/* Section 5: Reset Actions */}
      <Card data-testid="color-reset-section" className="gap-2 rounded-lg p-4">
        <PanelAccentLabel icon={RotateCcw} testId="color-reset-title">Reset</PanelAccentLabel>
        <Button type="button" variant="outline" className="h-auto min-h-9 w-full min-w-0 whitespace-normal py-2 text-xs leading-tight" data-testid="reset-product-area-background" onClick={resetProductAreaBackgroundToPalette}>
          Reset grid color to palette
        </Button>
        <Button type="button" variant="outline" className="h-auto min-h-9 w-full min-w-0 whitespace-normal py-2 text-xs leading-tight" data-testid="reset-card-backgrounds-white" onClick={resetCardBackgroundsToWhite}>
          Reset card backgrounds to white
        </Button>
        <Button type="button" variant="outline" className="h-auto min-h-9 w-full min-w-0 whitespace-normal py-2 text-xs leading-tight" data-testid="reset-product-name-backgrounds" onClick={resetProductNameBackgrounds}>
          Reset product name backgrounds
        </Button>
        <Button type="button" variant="outline" className="h-auto min-h-9 w-full min-w-0 whitespace-normal py-2 text-xs leading-tight" data-testid="reset-all-color-overrides" onClick={resetAllColorOverrides}>
          Reset all user color overrides
        </Button>
        <Button
          type="button"
          variant="ghost"
          className="h-auto min-h-9 w-full min-w-0 whitespace-normal py-2 text-xs leading-tight"
          data-testid="apply-brand-colors"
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
      </Card>
    </div>
  )
}
