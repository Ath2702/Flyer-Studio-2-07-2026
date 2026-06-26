"use client"

import { ChangeEvent, useState } from "react"
import { ImageIcon, Trash2, Upload } from "lucide-react"
import { toast } from "sonner"

import { LogoBadge } from "@/components/editor/canvas/LogoBadge"
import { LabeledSlider } from "@/components/editor/controls/LabeledSlider"
import { LogoPositionControl, nearestLegacyLogoPosition } from "@/components/editor/controls/LogoPositionControl"
import { SegmentedToggle } from "@/components/editor/controls/SegmentedToggle"
import { Toggle } from "@/components/editor/controls/Toggle"

import { Button } from "@/components/ui/button"
import { readHeroFileDimensions } from "@/lib/hero-image/read-hero-file-dimensions"
import { validateHeroAsset, type HeroAssetValidationResult } from "@/lib/hero-image/validate-hero-asset"
import { saveLocalImage, useLocalImages } from "@/lib/image-storage"
import { applyProductImageOverride } from "@/lib/normalize-product-state"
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
  
  const [isProcessingUpload, setIsProcessingUpload] = useState(false)
  const [uploadProgress, setUploadProgress] = useState<number | null>(null)
  
  const library = useLocalImages()
  const profile = useStoreProfile()
  const zones = useEditorStore((state) => state.zones)
  const selectedElement = useEditorStore((state) => state.selectedElement)
  const updateProductState = useEditorStore((state) => state.updateProductState)
  const updateZones = useEditorStore((state) => state.updateZones)
  const heroMode = zones?.hero.hero_mode
  const heroFit = safeHeroFit(heroMode, zones?.hero.hero_image_fit as HeroFitMode | undefined)
  const isFitMode = heroFit === "fit" && heroMode !== "designed_image"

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
        ...applyPaletteToZones(oldZones, wrapper.palette),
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

    setIsProcessingUpload(true)
    setUploadProgress(0)
    try {
      const imageUrl = await saveLocalImage(file, "editor-upload", false, setUploadProgress)
      updateProductState(productId, (state) => applyProductImageOverride(state, imageUrl))
      toast.success("Product image updated")
    } catch (err) {
      toast.error("Failed to upload image")
    } finally {
      setIsProcessingUpload(false)
      setUploadProgress(null)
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
        <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500">Images</div>
        <h2 className="mt-1 text-xl font-bold tracking-tight text-zinc-900 dark:text-white">{selectedElement.type === "hero" ? "Hero background" : "Image assets"}</h2>
      </header>
      <div className="grid gap-5 rounded-xl bg-gradient-to-b from-white to-slate-50/80 p-5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:from-white/[0.02] dark:to-white/[0.02] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] dark:ring-white/[0.05]">
        <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500">Your Store Logo</div>
        <div className="flex items-center gap-3">
          <LogoBadge logo_url={profile.logo_url} variant="footer" size="small" show_placeholder />
          <div className="grid min-w-0 flex-1 gap-2.5">
            <label className="inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-lg bg-white px-4 text-[13px] font-bold text-slate-900 shadow-sm ring-1 ring-slate-200 transition-all hover:bg-slate-50 hover:shadow-md dark:bg-zinc-100 dark:shadow-[0_0_15px_rgba(255,255,255,0.1)] dark:ring-0 dark:hover:bg-white dark:hover:shadow-[0_0_20px_rgba(255,255,255,0.2)]">
              <Upload className="size-4" /> Upload/Replace Logo
              <input type="file" accept="image/*" className="hidden" onChange={(event) => void uploadLogo(event)} />
            </label>
            <Button type="button" variant="ghost" size="sm" className="rounded-lg border border-zinc-200/60 bg-white text-[13px] text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:border-0 dark:bg-white/[0.02] dark:text-zinc-400 dark:hover:bg-white/[0.05] dark:hover:text-white" onClick={removeLogo} disabled={!profile.logo_url}>
              <Trash2 className="mr-1.5 size-4" /> Remove Logo
            </Button>
          </div>
        </div>
        <Toggle
          label="Show logo on hero"
          checked={Boolean(zones?.hero.show_logo_placeholder ?? zones?.hero.logoVisible)}
          onChange={(checked) => updateZones((oldZones) => ({ ...oldZones, hero: { ...oldZones.hero, show_logo_placeholder: checked, logoVisible: checked } }))}
        />
        <Toggle
          label="Show logo in footer"
          checked={Boolean(zones?.footer.logoVisible)}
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
      </div>
      <div className="grid gap-5 rounded-xl bg-gradient-to-b from-white to-slate-50/80 p-5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:from-white/[0.02] dark:to-white/[0.02] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] dark:ring-white/[0.05]">
        <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500">Hero Background</div>
        <p className="-mt-2 text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">Adjust how the hero image sits inside the flyer header.</p>
        <label className="grid gap-2 text-sm font-medium">
          Replace image
          <input
            type="file"
            accept="image/*"
            className="text-xs text-zinc-400 file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-red-50 file:px-4 file:py-1.5 file:text-[11px] file:font-bold file:uppercase file:tracking-wider file:text-red-600 file:transition-all hover:file:bg-red-100 dark:file:bg-red-500/10 dark:file:text-red-400 dark:hover:file:bg-red-500/20"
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
      </div>
      {selectedElement.type === "image" || selectedElement.type === "product" ? (
        <div className="grid gap-4 rounded-xl bg-gradient-to-b from-white to-slate-50/80 p-5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:from-white/[0.02] dark:to-white/[0.02] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] dark:ring-white/[0.05]">
          <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500">Selected product image</div>
          <label className="grid gap-2 text-sm font-medium">
            Upload product override
            <input type="file" accept="image/*" className="text-xs text-zinc-400 file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-red-50 file:px-4 file:py-1.5 file:text-[11px] file:font-bold file:uppercase file:tracking-wider file:text-red-600 file:transition-all hover:file:bg-red-100 dark:file:bg-red-500/10 dark:file:text-red-400 dark:hover:file:bg-red-500/20" onChange={(event) => void uploadSelectedProduct(event)} />
          </label>
        </div>
      ) : null}
      <div className="grid gap-4 rounded-xl bg-gradient-to-b from-white to-slate-50/80 p-5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:from-white/[0.02] dark:to-white/[0.02] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] dark:ring-white/[0.05]">
        <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500">Uploads</div>
        <Button type="button" variant="ghost" className="rounded-lg border border-dashed border-slate-300 bg-white font-medium text-slate-600 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)] transition-all hover:bg-slate-50 hover:text-slate-900 dark:border-white/10 dark:bg-white/[0.01] dark:text-zinc-300 dark:shadow-none dark:hover:bg-white/[0.05] dark:hover:text-white">
          <ImageIcon className="mr-1.5 size-4" /> Upload seasonal badge
        </Button>
        <Button type="button" variant="ghost" className="rounded-lg border border-dashed border-slate-300 bg-white font-medium text-slate-600 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)] transition-all hover:bg-slate-50 hover:text-slate-900 dark:border-white/10 dark:bg-white/[0.01] dark:text-zinc-300 dark:shadow-none dark:hover:bg-white/[0.05] dark:hover:text-white">
          <Upload className="mr-1.5 size-4" /> Bulk upload product images
        </Button>
        <Toggle label="Remove background for new uploads" checked={removeBg} onChange={setRemoveBg} />
        {library.length ? (
          <div className="grid grid-cols-3 gap-2">
            {library.slice(0, 9).map((image) => (
              <button key={image.id} type="button" data-testid="library-image" className="overflow-hidden rounded-lg border border-slate-200/80 bg-white p-1 shadow-sm transition-all hover:border-slate-300 hover:bg-slate-50 hover:shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)] dark:border-white/10 dark:bg-white/5 dark:hover:border-white/20 dark:hover:bg-white/10" title={`Apply ${image.display_name}`} onClick={() => applyAsset(image.image_url)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={image.image_url} alt={image.display_name} loading="lazy" className="aspect-square w-full object-contain" />
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  )
}
