"use client"

import { ChangeEvent, useEffect, useState } from "react"
import { toast } from "sonner"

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
      update("logo_url", imageUrl)
      toast.success("Store logo attached")
    } finally {
      event.target.value = ""
    }
  }

  return (
    <div data-editor-panel="store" data-testid="panel-store" className="grid gap-4 p-4">
      <header>
        <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Store</div>
        <h2 className="mt-1 text-lg font-bold">Footer store details</h2>
      </header>
      <Card className="gap-4 rounded-lg p-4">
        <label className="grid gap-2 text-sm font-medium">
          Store logo
          <input type="file" accept="image/*" className="text-xs" onChange={(event) => void uploadLogo(event)} />
        </label>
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
        <Toggle label="Footer visible" checked={true} onChange={() => undefined} />
        <Toggle label="Social icons visible" checked={Boolean(zones?.footer.socialIconsVisible)} onChange={(checked) => updateZones((oldZones) => ({ ...oldZones, footer: { ...oldZones.footer, socialIconsVisible: checked } }))} />
        <Toggle label="QR / Google Maps placeholder visible" checked={Boolean(zones?.footer.qrVisible)} onChange={(checked) => updateZones((oldZones) => ({ ...oldZones, footer: { ...oldZones.footer, qrVisible: checked } }))} />
        <Button type="button" onClick={() => saveStoreProfile(draft)}>
          Save store settings
        </Button>
      </Card>
    </div>
  )
}
