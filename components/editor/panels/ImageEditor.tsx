"use client"

import { ChangeEvent, useState } from "react"
import { FolderOpen, ImageIcon, Store as StoreIcon, Trash2, Upload } from "lucide-react"
import { toast } from "sonner"

import { LogoBadge } from "@/components/editor/canvas/LogoBadge"
import { LabeledSlider } from "@/components/editor/controls/LabeledSlider"
import { LogoPositionControl, nearestLegacyLogoPosition } from "@/components/editor/controls/LogoPositionControl"
import { PanelAccentLabel } from "@/components/editor/controls/PanelAccentLabel"
import { SegmentedToggle } from "@/components/editor/controls/SegmentedToggle"
import { Toggle } from "@/components/editor/controls/Toggle"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { readHeroFileDimensions } from "@/lib/hero-image/read-hero-file-dimensions"
import { validateHeroAsset, type HeroAssetValidationResult } from "@/lib/hero-image/validate-hero-asset"
import { deriveSupabaseImageBankThumbnailUrl } from "@/lib/image-bank-thumbnails"
import { saveLocalImage, useLocalImages } from "@/lib/image-storage"
import { applyProductImageOverride } from "@/lib/normalize-product-state"
import { syncFlyerProductToInventory } from "@/lib/inventory-sync"
import { applyPaletteToZones } from "@/lib/palette/apply-to-zones"
import { readHeroPixels } from "@/lib/palette/hero-pixels"
import type { PaletteWrapper } from "@/lib/palette/wrapper"
import { saveStoreProfile, useStoreProfile } from "@/lib/store-profile"
import { useEditorStore } from "@/lib/editor-store"

type HeroFitMode = "fit" | "fill" | "crop"
const DESIGNED_HERO_SAFE_OFFSET_Y = -80

function safeHeroFit(heroMode: string | undefined, explicitFit: HeroFitMode | undefined): HeroFitMode {
  if (explicitFit) return explicitFit
  return heroMode === "designed_image" ? "fill" : "fill"
}

export function ImageEditor() {
  const [removeBg, setRemoveBg] = useState(true)
  const [heroAssetValidation, setHeroAssetValidation] = useState<HeroAssetValidationResult | null>(null)
  
  const library = useLocalImages()
  const profile = useStoreProfile()
  const zones = useEditorStore((state) => state.zones)
  const selectedElement = useEditorStore((state) => state.selectedElement)
  const updateProductState = useEditorStore((state) => state.updateProductState)
  const updateZones = useEditorStore((state) => state.updateZones)
  const heroMode = zones?.hero.hero_mode
  const heroFit = safeHeroFit(heroMode, zones?.hero.hero_image_fit as HeroFitMode | undefined)
  const isFitMode = heroFit === "fit" && heroMode !== "designed_image"
  const heroPreviewUrl = zones?.hero.backgroundImage?.trim() || null
  const hasLogo = Boolean(profile.logo_url)
  const showLogoOnHero = Boolean(zones?.hero.show_logo_placeholder ?? zones?.hero.logoVisible)
  const showLogoInFooter = Boolean(zones?.footer.logoVisible)
  const logoActiveLocations = [showLogoOnHero ? "hero" : null, showLogoInFooter ? "footer" : null].filter(
    (value): value is string => Boolean(value)
  )

  async function generatePaletteForHero(imageUrl: string) {
    try {
      const pixels = await readHeroPixels(imageUrl)
      if (!pixels) return

      const response = await fetch("/api/templates/palette-from-hero", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pixels }),
      })
      if (!response.ok) return

      const { wrapper } = (await response.json()) as { wrapper: PaletteWrapper }
      updateZones((oldZones) => ({
        ...applyPaletteToZones(oldZones, wrapper.palette, { syncProductAreaBackground: true }),
        style_json: wrapper,
      }))
      toast.success("Palette generated from hero")
    } catch {
      // Best-effort enhancement only. The user can still click Generate palette
      // from hero after choosing a CORS-readable image.
    }
  }

  async function uploadHero(file?: File) {
    if (!file) return
    try {
      const dimensions = await readHeroFileDimensions(file)
      const validation = validateHeroAsset({
        width: dimensions.width,
        height: dimensions.height,
        fileSizeBytes: file.size,
        mode: heroMode,
      })
      setHeroAssetValidation(validation)

      if (validation.severity === "error") {
        toast.error(validation.message)
        return
      }

      if (validation.severity === "warning") {
        toast.warning(validation.message)
      }

      const imageUrl = await saveLocalImage(file, "editor-upload")
      if (!imageUrl) {
        toast.error("Could not process this image. Try a smaller file or a different format.")
        return
      }
      updateZones((oldZones) => ({
        ...oldZones,
        hero: {
          ...oldZones.hero,
          backgroundImage: imageUrl,
          hero_image_fit: oldZones.hero.hero_mode === "designed_image" ? "fill" : oldZones.hero.hero_image_fit,
          hero_image_scale: oldZones.hero.hero_mode === "designed_image" ? 100 : oldZones.hero.hero_image_scale,
          hero_image_offset_x: oldZones.hero.hero_mode === "designed_image" ? 0 : oldZones.hero.hero_image_offset_x,
          hero_image_offset_y: oldZones.hero.hero_mode === "designed_image" ? DESIGNED_HERO_SAFE_OFFSET_Y : oldZones.hero.hero_image_offset_y,
        },
      }))
      toast.success("Hero image updated")
      void generatePaletteForHero(imageUrl)
    } catch {
      const validation = validateHeroAsset({ width: 0, height: 0, fileSizeBytes: file.size, mode: heroMode })
      setHeroAssetValidation(validation)
      toast.error(validation.message)
    }
  }

  async function uploadLogo(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return

    try {
      const imageUrl = await saveLocalImage(file, "library-upload", false)
      if (!imageUrl) {
        toast.error("Could not process this image. Try a smaller file or a different format.")
        return
      }
      saveStoreProfile({ logo_url: imageUrl })
      toast.success("Logo updated")
    } finally {
      event.target.value = ""
    }
  }

  function removeLogo() {
    saveStoreProfile({ logo_url: undefined })
    toast.success("Logo removed")
  }

  async function uploadSelectedProduct(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    event.target.value = ""

    const productId = selectedElement.type === "image" ? selectedElement.elementId : selectedElement.type === "product" ? selectedElement.productId : null
    if (!productId) return

    try {
      const imageUrl = await saveLocalImage(file, "editor-upload", false)
      if (!imageUrl) {
        toast.error("Could not process this image. Try a smaller file or a different format.")
        return
      }
      updateProductState(productId, (state) => applyProductImageOverride(state, imageUrl))
      // Remember the new product image (plus any price already on it) to store
      // inventory so it carries over to the next flyer. Best-effort.
      const store = useEditorStore.getState()
      syncFlyerProductToInventory(
        store.products.find((item) => item.id === productId),
        store.productStates.find((item) => item.productId === productId)
      )
      toast.success("Product image updated")
    } catch {
      toast.error("Failed to upload image")
    }
  }

  function applyAsset(imageUrl: string) {
    if (selectedElement.type === "image" || selectedElement.type === "product") {
      const productId = selectedElement.type === "image" ? selectedElement.elementId : selectedElement.productId
      updateProductState(productId, (state) => applyProductImageOverride(state, imageUrl))
      toast.success("Asset applied to product")
      return
    }

    updateZones((oldZones) => ({ ...oldZones, hero: { ...oldZones.hero, backgroundImage: imageUrl } }))
    void generatePaletteForHero(imageUrl)
    toast.success("Asset applied to hero")
  }

  return (
    <div data-editor-panel="images" data-testid="panel-images" className="grid gap-6 p-5">
      <header>
        <PanelAccentLabel icon={ImageIcon} testId="images-panel-title">Images</PanelAccentLabel>
        <h2 className="mt-1 text-lg font-bold">{selectedElement.type === "hero" ? "Hero background" : "Image assets"}</h2>
      </header>
      {/* HERO IMAGE first — users reach for the hero image before the logo. */}
      <Card data-testid="hero-image-section" className="gap-4 rounded-lg p-4">
        <div>
          <PanelAccentLabel icon={FolderOpen} testId="hero-image-title">Hero image</PanelAccentLabel>
          <p className="mt-1 text-xs text-muted-foreground">The big picture at the top of your flyer. Replace it, then fine-tune how it sits.</p>
        </div>
        <div className="grid gap-2">
          <div className="text-xs font-medium text-muted-foreground">Current hero image</div>
          <div
            data-testid="hero-image-preview"
            className="relative h-20 w-full max-w-[220px] overflow-hidden rounded-md border bg-muted"
          >
            {heroPreviewUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={heroPreviewUrl}
                alt="Current hero image"
                className="h-full w-full object-contain"
                loading="lazy"
                decoding="async"
              />
            ) : (
              <div
                data-testid="hero-image-preview-empty"
                className="grid h-full w-full place-items-center px-2 text-center text-xs font-medium text-muted-foreground"
              >
                No hero image yet
              </div>
            )}
          </div>
        </div>
        {/* Styled picker (basket pattern): neutral button, green folder icon so the
            replace action is easy to spot. Hidden native input keeps file dialog. */}
        <label className="inline-flex h-9 w-fit cursor-pointer items-center justify-center gap-2 rounded-md border border-input bg-background px-3 text-sm font-medium shadow-sm transition hover:bg-accent hover:text-accent-foreground">
          <FolderOpen data-testid="hero-replace-icon" className="size-4 text-emerald-600" aria-hidden />
          {heroPreviewUrl ? "Replace image" : "Choose image"}
          <input
            type="file"
            accept="image/*"
            aria-label="Replace hero image"
            className="hidden"
            onChange={(event) => {
              const input = event.currentTarget
              void uploadHero(input.files?.[0]).finally(() => {
                input.value = ""
              })
            }}
          />
        </label>
        {heroAssetValidation ? (
          <div
            role="status"
            data-testid="hero-asset-validation"
            className={
              heroAssetValidation.severity === "error"
                ? "rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-600 shadow-sm dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400 dark:shadow-[inset_0_1px_0_rgba(239,68,68,0.1)]"
                : heroAssetValidation.severity === "warning"
                  ? "rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-600 shadow-sm dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-400 dark:shadow-[inset_0_1px_0_rgba(245,158,11,0.1)]"
                  : "rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-600 shadow-sm dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-400 dark:shadow-[inset_0_1px_0_rgba(16,185,129,0.1)]"
            }
          >
            <div className="font-semibold">{heroAssetValidation.message}</div>
            <div className="mt-1">
              Aspect ratio: {heroAssetValidation.aspectRatio.toFixed(2)}. Recommended hero size: 3660 x 2060 or 3840 x 2160.
            </div>
          </div>
        ) : null}
        <SegmentedToggle
          label="Fit mode"
          value={heroFit}
          options={[{ label: "Fit", value: "fit" }, { label: "Fill", value: "fill" }, { label: "Crop", value: "crop" }]}
          testIdPrefix="hero-fit"
          onChange={(value) =>
            updateZones((oldZones) => ({
              ...oldZones,
              hero: {
                ...oldZones.hero,
                hero_image_fit: value,
                ...(value === "fit" && oldZones.hero.hero_mode !== "designed_image" ? { hero_image_scale: 100, hero_image_offset_x: 0, hero_image_offset_y: 0 } : {}),
              },
            }))
          }
        />
        <LabeledSlider
          label="Image zoom"
          min={50}
          max={200}
          step={1}
          suffix="%"
          value={isFitMode ? 100 : zones?.hero.hero_image_scale ?? 100}
          testId="slider-hero-zoom"
          disabled={isFitMode}
          onChange={(value) => updateZones((oldZones) => ({ ...oldZones, hero: { ...oldZones.hero, hero_image_scale: value } }))}
        />
        <LabeledSlider
          label="Horizontal position"
          min={-100}
          max={100}
          step={1}
          suffix="%"
          value={isFitMode ? 0 : zones?.hero.hero_image_offset_x ?? 0}
          testId="slider-hero-x"
          disabled={isFitMode}
          onChange={(value) => updateZones((oldZones) => ({ ...oldZones, hero: { ...oldZones.hero, hero_image_offset_x: value } }))}
        />
        <LabeledSlider
          label="Vertical position"
          min={-100}
          max={100}
          step={1}
          suffix="%"
          value={isFitMode ? 0 : zones?.hero.hero_image_offset_y ?? (heroMode === "designed_image" ? DESIGNED_HERO_SAFE_OFFSET_Y : 0)}
          testId="slider-hero-y"
          disabled={isFitMode}
          onChange={(value) => updateZones((oldZones) => ({ ...oldZones, hero: { ...oldZones.hero, hero_image_offset_y: value } }))}
        />
        <LabeledSlider label="Overlay darkness" min={0} max={1} step={0.05} value={zones?.hero.overlayDarkness ?? 0} testId="slider-overlay-darkness" deferMs={100} onChange={(value) => updateZones((oldZones) => ({ ...oldZones, hero: { ...oldZones.hero, overlayDarkness: value } }))} />
        <Button
          type="button"
          variant="ghost"
          className="rounded-lg border border-slate-200/60 bg-white font-medium text-slate-600 transition-all hover:bg-slate-50 hover:text-slate-900 shadow-sm hover:shadow-md dark:border-0 dark:bg-white/[0.02] dark:text-zinc-300 dark:hover:bg-white/[0.05] dark:hover:text-white"
          data-testid="hero-reset-position"
          onClick={() =>
            updateZones((oldZones) => ({
              ...oldZones,
              hero: {
                ...oldZones.hero,
                hero_image_fit: "fill",
                hero_image_scale: 100,
                hero_image_offset_x: 0,
                hero_image_offset_y: oldZones.hero.hero_mode === "designed_image" ? DESIGNED_HERO_SAFE_OFFSET_Y : 0,
              },
            }))
          }
        >
          Reset Image Position
        </Button>
        <Button type="button" variant="ghost" className="rounded-lg border border-zinc-200/60 bg-white font-medium text-zinc-600 transition-all hover:bg-red-50 hover:text-red-600 dark:border-0 dark:bg-white/[0.02] dark:text-zinc-300 dark:hover:bg-white/[0.05] dark:hover:text-red-400" onClick={() => updateZones((oldZones) => ({ ...oldZones, hero: { ...oldZones.hero, backgroundImage: null } }))}>
          <Trash2 className="mr-1.5 size-4" /> Remove hero image
        </Button>
      </Card>
      {/* STORE LOGO below the hero controls. Live preview + plain-language status
          so a shop owner can see whether their logo is active and where. */}
      <Card data-testid="store-logo-section" className="gap-4 rounded-lg p-4">
        <div>
          <PanelAccentLabel icon={StoreIcon} testId="store-logo-title">Store logo</PanelAccentLabel>
          <p className="mt-1 text-xs text-muted-foreground">Your shop logo. Upload it once, then choose where it shows.</p>
        </div>
        <div className="flex items-center gap-3">
          <div
            data-testid="logo-preview"
            className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-md border bg-white p-1"
          >
            {hasLogo ? (
              <LogoBadge logo_url={profile.logo_url} variant="footer" size="small" testId="logo-preview-badge" />
            ) : (
              <span data-testid="logo-empty-state" className="px-1 text-center text-[10px] font-semibold leading-tight text-muted-foreground">
                No logo uploaded
              </span>
            )}
          </div>
          <div className="grid min-w-0 flex-1 gap-2">
            <label className="inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground shadow hover:bg-primary/90">
              <Upload className="size-4 text-emerald-100" /> {hasLogo ? "Replace logo" : "Upload logo"}
              <input type="file" accept="image/*" className="hidden" onChange={(event) => void uploadLogo(event)} />
            </label>
            <Button type="button" variant="outline" size="sm" onClick={removeLogo} disabled={!hasLogo}>
              <Trash2 /> Remove logo
            </Button>
          </div>
        </div>
        <p data-testid="logo-active-state" className="text-xs text-muted-foreground">
          {!hasLogo
            ? "Upload a logo to show it on the hero or footer."
            : logoActiveLocations.length
              ? `Showing on ${logoActiveLocations.join(" and ")}.`
              : "Logo is hidden — turn on a switch below to show it."}
        </p>
        <Toggle
          label="Show logo on hero"
          checked={showLogoOnHero}
          onChange={(checked) => updateZones((oldZones) => ({ ...oldZones, hero: { ...oldZones.hero, show_logo_placeholder: checked, logoVisible: checked } }))}
        />
        <Toggle
          label="Show logo in footer"
          checked={showLogoInFooter}
          onChange={(checked) => updateZones((oldZones) => ({ ...oldZones, footer: { ...oldZones.footer, logoVisible: checked } }))}
        />
        <LogoPositionControl
          value={zones?.hero.logo_position_xy}
          fallbackPosition={zones?.hero.logo_position ?? zones?.hero.logoPosition ?? "top-left"}
          onChange={(value) =>
            updateZones((oldZones) => {
              const legacyPosition = nearestLegacyLogoPosition(value)
              return {
                ...oldZones,
                hero: {
                  ...oldZones.hero,
                  logo_position_xy: value,
                  logo_position: legacyPosition,
                  logoPosition: legacyPosition,
                },
              }
            })
          }
        />
        <SegmentedToggle
          label="Logo size"
          value={zones?.hero.logo_size ?? zones?.hero.logoSize ?? "medium"}
          options={[
            { label: "Small", value: "small" },
            { label: "Medium", value: "medium" },
            { label: "Large", value: "large" },
          ]}
          onChange={(value) => updateZones((oldZones) => ({ ...oldZones, hero: { ...oldZones.hero, logo_size: value, logoSize: value } }))}
        />
      </Card>
      {selectedElement.type === "image" || selectedElement.type === "product" ? (
        <div className="grid gap-4 rounded-xl bg-gradient-to-b from-white to-slate-50/80 p-5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:from-white/[0.02] dark:to-white/[0.02] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] dark:ring-white/[0.05]">
          <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500">Selected product image</div>
          <label className="grid gap-2 text-sm font-medium">
            Upload product override
            <input type="file" accept="image/*" className="text-xs text-zinc-400 file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-red-50 file:px-4 file:py-1.5 file:text-[11px] file:font-bold file:uppercase file:tracking-wider file:text-red-600 file:transition-all hover:file:bg-red-100 dark:file:bg-red-500/10 dark:file:text-red-400 dark:hover:file:bg-red-500/20" onChange={(event) => void uploadSelectedProduct(event)} />
          </label>
        </div>
      ) : null}
      <div className="grid gap-4 rounded-lg p-4">
        <PanelAccentLabel icon={Upload} testId="image-uploads-title">Uploads</PanelAccentLabel>
        <Button type="button" variant="outline">
          <ImageIcon className="text-emerald-600" /> Upload seasonal badge
        </Button>
        <Button type="button" variant="outline">
          <Upload className="text-emerald-600" /> Bulk upload product images
        </Button>
        <Toggle label="Remove background for new uploads" checked={removeBg} onChange={setRemoveBg} />
        {library.length ? (
          <div className="grid grid-cols-3 gap-2">
            {library.slice(0, 9).map((image) => (
              <button key={image.id} type="button" data-testid="library-image" className="overflow-hidden rounded-lg border border-slate-200/80 bg-white p-1 shadow-sm transition-all hover:border-slate-300 hover:bg-slate-50 hover:shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)] dark:border-white/10 dark:bg-white/5 dark:hover:border-white/20 dark:hover:bg-white/10" title={`Apply ${image.display_name}`} onClick={() => applyAsset(image.image_url)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={deriveSupabaseImageBankThumbnailUrl(image.image_url) ?? image.image_url}
                  alt={image.display_name}
                  loading="lazy"
                  decoding="async"
                  className="aspect-square w-full object-contain"
                />
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  )
}
