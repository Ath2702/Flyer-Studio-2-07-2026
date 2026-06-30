"use client"

import { ChangeEvent, useEffect, useState } from "react"
import { ImageIcon, MapPin, Store as StoreIcon, Trash2, Upload } from "lucide-react"
import { toast } from "sonner"

import { LogoBadge } from "@/components/editor/canvas/LogoBadge"
import { LogoPositionControl, nearestLegacyLogoPosition } from "@/components/editor/controls/LogoPositionControl"
import { PanelAccentLabel } from "@/components/editor/controls/PanelAccentLabel"
import { SegmentedToggle } from "@/components/editor/controls/SegmentedToggle"
import { Toggle } from "@/components/editor/controls/Toggle"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { saveLocalImage } from "@/lib/image-storage"
import { getStoreProfile, saveStoreProfile, useStoreProfile, type StoreProfile } from "@/lib/store-profile"
import { useEditorStore } from "@/lib/editor-store"

export function StoreEditor() {
  const profile = useStoreProfile()
  const [draft, setDraft] = useState<StoreProfile>(() => getStoreProfile())
  const zones = useEditorStore((state) => state.zones)
  const updateZones = useEditorStore((state) => state.updateZones)

  useEffect(() => {
    setDraft(profile)
  }, [profile])

  function update<K extends keyof StoreProfile>(key: K, value: StoreProfile[K]) {
    setDraft((current) => ({ ...current, [key]: value }))
  }

  async function uploadLogo(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return

    try {
      const imageUrl = await saveLocalImage(file, "library-upload")
      if (!imageUrl) {
        toast.error("Could not process this image. Try a smaller file or a different format.")
        return
      }
      update("logo_url", imageUrl)
      saveStoreProfile({ logo_url: imageUrl })
      toast.success("Store logo attached")
    } finally {
      event.target.value = ""
    }
  }

  function removeLogo() {
    update("logo_url", undefined)
    saveStoreProfile({ logo_url: undefined })
    toast.success("Store logo removed")
  }

  return (
    <div data-editor-panel="store" data-testid="panel-store" className="grid gap-4 p-4">
      <header>
        <PanelAccentLabel icon={StoreIcon} testId="store-panel-title">Store</PanelAccentLabel>
        <h2 className="mt-1 text-lg font-bold">Footer store details</h2>
      </header>
      <Card className="gap-4 rounded-lg p-4">
        <div className="grid gap-3">
          <PanelAccentLabel icon={ImageIcon} testId="store-logo-title" uppercase={false} className="text-sm">
            Your Store Logo
          </PanelAccentLabel>
          <div className="flex items-center gap-3">
            <LogoBadge logo_url={draft.logo_url} variant="footer" size="small" show_placeholder />
            <div className="grid min-w-0 flex-1 gap-2">
              <label className="inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground shadow hover:bg-primary/90">
                <Upload className="size-4 text-emerald-100" /> Upload/Replace Logo
                <input type="file" accept="image/*" className="hidden" onChange={(event) => void uploadLogo(event)} />
              </label>
              <Button type="button" variant="outline" size="sm" onClick={removeLogo} disabled={!draft.logo_url}>
                <Trash2 /> Remove Logo
              </Button>
            </div>
          </div>
        </div>
        <label className="grid gap-2 text-sm font-medium">
          Store name
          <Input value={draft.name} onChange={(event) => update("name", event.target.value)} />
        </label>
        <label className="grid gap-2 text-sm font-medium">
          Address
          <Input value={draft.address} onChange={(event) => update("address", event.target.value)} />
        </label>
        <label className="grid gap-2 text-sm font-medium">
          Phone
          <Input value={draft.phone ?? ""} onChange={(event) => update("phone", event.target.value)} />
        </label>
        <label className="grid gap-2 text-sm font-medium">
          WhatsApp number
          <Input value={draft.whatsapp_number} onChange={(event) => update("whatsapp_number", event.target.value)} />
        </label>
      </Card>
      <Card className="gap-3 rounded-lg p-4">
        <PanelAccentLabel icon={MapPin} testId="store-logo-placement-title">Your Store Logo Placement</PanelAccentLabel>
        <Toggle
          label="Show logo on hero"
          checked={Boolean(zones?.hero.show_logo_placeholder ?? zones?.hero.logoVisible)}
          onChange={(checked) =>
            updateZones((oldZones) => ({
              ...oldZones,
              hero: { ...oldZones.hero, show_logo_placeholder: checked, logoVisible: checked },
            }))
          }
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
      <Card className="gap-3 rounded-lg p-4">
        <PanelAccentLabel icon={StoreIcon} testId="store-footer-title">Footer</PanelAccentLabel>
        <Toggle label="Footer visible" checked={true} onChange={() => undefined} />
        <Toggle label="Social icons visible" checked={Boolean(zones?.footer.socialIconsVisible)} onChange={(checked) => updateZones((oldZones) => ({ ...oldZones, footer: { ...oldZones.footer, socialIconsVisible: checked } }))} />
        {/* The "QR / Google Maps placeholder visible" toggle was removed from the editor.
            The footer.qrVisible field is kept (defaults false; old flyers don't crash) and
            FooterZone still respects it, but it is no longer surfaced as a control. */}
        <Button type="button" onClick={() => saveStoreProfile(draft)}>
          Save store settings
        </Button>
      </Card>
    </div>
  )
}
