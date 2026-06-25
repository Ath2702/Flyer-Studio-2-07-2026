"use client"

import { ChangeEvent, useState } from "react"
import { ImageIcon, Trash2, Upload } from "lucide-react"
import { toast } from "sonner"

import { LogoBadge } from "@/components/editor/canvas/LogoBadge"
import { LabeledSlider } from "@/components/editor/controls/LabeledSlider"
import { LogoPositionControl, nearestLegacyLogoPosition } from "@/components/editor/controls/LogoPositionControl"
import { SegmentedToggle } from "@/components/editor/controls/SegmentedToggle"
import { Toggle } from "@/components/editor/controls/Toggle"
import { BackgroundRemovalPrompt } from "@/components/ui/background-removal-prompt"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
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
  
  const [pendingUpload, setPendingUpload] = useState<File | null>(null)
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
    setPendingUpload(file)
    event.target.value = ""
  }

  async function handleUploadConfirm(shouldRemoveBg: boolean) {
    if (!pendingUpload) return
    const productId = selectedElement.type === "image" ? selectedElement.elementId : selectedElement.type === "product" ? selectedElement.productId : null
    if (!productId) {
      setPendingUpload(null)
      return
    }

    setIsProcessingUpload(true)
    setUploadProgress(0)
    try {
      const imageUrl = await saveLocalImage(pendingUpload, "editor-upload", shouldRemoveBg, setUploadProgress)
      updateProductState(productId, (state) => applyProductImageOverride(state, imageUrl))
      toast.success("Product image updated")
    } finally {
      setIsProcessingUpload(false)
      setUploadProgress(null)
      setPendingUpload(null)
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
    <div data-editor-panel="images" data-testid="panel-images" className="grid gap-4 p-4">
      <header>
        <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Images</div>
        <h2 className="mt-1 text-lg font-bold">{selectedElement.type === "hero" ? "Hero background" : "Image assets"}</h2>
      </header>
      <Card className="gap-4 rounded-lg p-4">
        <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Your Store Logo</div>
        <div className="flex items-center gap-3">
          <LogoBadge logo_url={profile.logo_url} variant="footer" size="small" show_placeholder />
          <div className="grid min-w-0 flex-1 gap-2">
            <label className="inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground shadow hover:bg-primary/90">
              <Upload className="size-4" /> Upload/Replace Logo
              <input type="file" accept="image/*" className="hidden" onChange={(event) => void uploadLogo(event)} />
            </label>
            <Button type="button" variant="outline" size="sm" onClick={removeLogo} disabled={!profile.logo_url}>
              <Trash2 /> Remove Logo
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
      </Card>
      <Card className="gap-4 rounded-lg p-4">
        <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Hero Background</div>
        <p className="text-xs text-muted-foreground">Adjust how the hero image sits inside the flyer header.</p>
        <label className="grid gap-2 text-sm font-medium">
          Replace image
          <input
            type="file"
            accept="image/*"
            className="text-xs"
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
                ? "rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800"
                : heroAssetValidation.severity === "warning"
                  ? "rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900"
                  : "rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900"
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
          variant="outline"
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
        <Button type="button" variant="outline" onClick={() => updateZones((oldZones) => ({ ...oldZones, hero: { ...oldZones.hero, backgroundImage: null } }))}>
          <Trash2 /> Remove hero image
        </Button>
      </Card>
      {selectedElement.type === "image" || selectedElement.type === "product" ? (
        <Card className="gap-4 rounded-lg p-4">
          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Selected product image</div>
          <label className="grid gap-2 text-sm font-medium">
            Upload product override
            <input type="file" accept="image/*" className="text-xs" onChange={(event) => void uploadSelectedProduct(event)} />
          </label>
        </Card>
      ) : null}
      <Card className="gap-4 rounded-lg p-4">
        <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Uploads</div>
        <Button type="button" variant="outline">
          <ImageIcon /> Upload seasonal badge
        </Button>
        <Button type="button" variant="outline">
          <Upload /> Bulk upload product images
        </Button>
        <Toggle label="Remove background for new uploads" checked={removeBg} onChange={setRemoveBg} />
        {library.length ? (
          <div className="grid grid-cols-3 gap-2">
            {library.slice(0, 9).map((image) => (
              <button key={image.id} type="button" data-testid="library-image" className="overflow-hidden rounded-lg border bg-white" title={`Apply ${image.display_name}`} onClick={() => applyAsset(image.image_url)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={image.image_url} alt={image.display_name} loading="lazy" className="aspect-square w-full object-contain p-1" />
              </button>
            ))}
          </div>
        ) : null}
      </Card>

      {pendingUpload ? (
        <BackgroundRemovalPrompt
          open={true}
          isProcessing={isProcessingUpload}
          progress={uploadProgress}
          onOpenChange={(open) => !open && setPendingUpload(null)}
          onConfirm={handleUploadConfirm}
        />
      ) : null}
    </div>
  )
}
