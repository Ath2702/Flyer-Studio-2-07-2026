"use client"

import { ChangeEvent, useState } from "react"
import { ImageIcon, Trash2, Upload } from "lucide-react"
import { toast } from "sonner"

import { LogoBadge } from "@/components/editor/canvas/LogoBadge"
import { LabeledSlider } from "@/components/editor/controls/LabeledSlider"
import { SegmentedToggle } from "@/components/editor/controls/SegmentedToggle"
import { Toggle } from "@/components/editor/controls/Toggle"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { saveLocalImage, useLocalImages } from "@/lib/image-storage"
import { saveStoreProfile, useStoreProfile } from "@/lib/store-profile"
import { useEditorStore } from "@/lib/editor-store"

type FitMode = "Fit" | "Fill" | "Crop"

export function ImageEditor() {
  const [fitMode, setFitMode] = useState<FitMode>("Fill")
  const [removeBg, setRemoveBg] = useState(true)
  const library = useLocalImages()
  const profile = useStoreProfile()
  const zones = useEditorStore((state) => state.zones)
  const selectedElement = useEditorStore((state) => state.selectedElement)
  const updateProductState = useEditorStore((state) => state.updateProductState)
  const updateZones = useEditorStore((state) => state.updateZones)

  async function uploadHero(file?: File) {
    if (!file) return
    const imageUrl = await saveLocalImage(file, "editor-upload")
    updateZones((oldZones) => ({ ...oldZones, hero: { ...oldZones.hero, backgroundImage: imageUrl } }))
    toast.success("Hero image updated")
  }

  async function uploadLogo(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return

    try {
      const imageUrl = await saveLocalImage(file, "library-upload")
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
    const productId = selectedElement.type === "image" ? selectedElement.elementId : selectedElement.type === "product" ? selectedElement.productId : null
    if (!file || !productId) return

    try {
      const imageUrl = await saveLocalImage(file, "editor-upload")
      updateProductState(productId, (state) => ({
        ...state,
        custom_image_url: imageUrl,
        image_url: imageUrl,
        override: {
          ...state.override,
          custom_image_url: imageUrl,
          image_url: imageUrl,
        },
      }))
      toast.success("Product image updated")
    } finally {
      event.target.value = ""
    }
  }

  function applyAsset(imageUrl: string) {
    if (selectedElement.type === "image" || selectedElement.type === "product") {
      const productId = selectedElement.type === "image" ? selectedElement.elementId : selectedElement.productId
      updateProductState(productId, (state) => ({
        ...state,
        custom_image_url: imageUrl,
        image_url: imageUrl,
        override: {
          ...state.override,
          custom_image_url: imageUrl,
          image_url: imageUrl,
        },
      }))
      toast.success("Asset applied to product")
      return
    }

    updateZones((oldZones) => ({ ...oldZones, hero: { ...oldZones.hero, backgroundImage: imageUrl } }))
    toast.success("Asset applied to hero")
  }

  return (
    <div data-editor-panel="images" data-testid="panel-images" className="grid gap-4 p-4">
      <header>
        <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Images</div>
        <h2 className="mt-1 text-lg font-bold">{selectedElement.type === "hero" ? "Hero background" : "Image assets"}</h2>
      </header>
      <Card className="gap-4 rounded-lg p-4">
        <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Logo</div>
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
        <SegmentedToggle
          label="Logo position"
          value={zones?.hero.logo_position ?? zones?.hero.logoPosition ?? "top-left"}
          options={[
            { label: "Left", value: "top-left" },
            { label: "Center", value: "top-center" },
            { label: "Right", value: "top-right" },
          ]}
          onChange={(value) => updateZones((oldZones) => ({ ...oldZones, hero: { ...oldZones.hero, logo_position: value, logoPosition: value } }))}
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
        <label className="grid gap-2 text-sm font-medium">
          Replace image
          <input type="file" accept="image/*" className="text-xs" onChange={(event) => uploadHero(event.target.files?.[0])} />
        </label>
        <Button type="button" variant="outline" onClick={() => updateZones((oldZones) => ({ ...oldZones, hero: { ...oldZones.hero, backgroundImage: null } }))}>
          <Trash2 /> Remove hero image
        </Button>
        <SegmentedToggle label="Fit" value={fitMode} options={[{ label: "Fit", value: "Fit" }, { label: "Fill", value: "Fill" }, { label: "Crop", value: "Crop" }]} onChange={setFitMode} />
        <LabeledSlider label="Overlay darkness" min={0} max={1} step={0.05} value={zones?.hero.overlayDarkness ?? 0} testId="slider-overlay-darkness" onChange={(value) => updateZones((oldZones) => ({ ...oldZones, hero: { ...oldZones.hero, overlayDarkness: value } }))} />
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
    </div>
  )
}
