"use client"

import { ChangeEvent, useEffect, useState } from "react"
import { Trash2, Upload } from "lucide-react"
import { toast } from "sonner"

import { LogoBadge } from "@/components/editor/canvas/LogoBadge"
import { LogoPositionControl, nearestLegacyLogoPosition } from "@/components/editor/controls/LogoPositionControl"
import { SegmentedToggle } from "@/components/editor/controls/SegmentedToggle"
import { Toggle } from "@/components/editor/controls/Toggle"
import { Button } from "@/components/ui/button"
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
    <div data-editor-panel="store" data-testid="panel-store" className="grid gap-6 p-5">
      <header>
        <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500">Store</div>
        <h2 className="mt-1 text-xl font-bold tracking-tight text-zinc-900 dark:text-white">Footer store details</h2>
      </header>
      <div className="grid gap-5 rounded-xl bg-gradient-to-b from-white to-slate-50/80 p-5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:from-white/[0.02] dark:to-white/[0.02] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] dark:ring-white/[0.05]">
        <div className="grid gap-3">
          <div className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">Your Store Logo</div>
          <div className="flex items-center gap-3">
            <LogoBadge logo_url={draft.logo_url} variant="footer" size="small" show_placeholder />
            <div className="grid min-w-0 flex-1 gap-2.5">
              <label className="inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-lg bg-white px-4 text-[13px] font-bold text-slate-900 shadow-sm ring-1 ring-slate-200 transition-all hover:bg-slate-50 hover:shadow-md dark:bg-zinc-100 dark:shadow-[0_0_15px_rgba(255,255,255,0.1)] dark:ring-0 dark:hover:bg-white dark:hover:shadow-[0_0_20px_rgba(255,255,255,0.2)]">
                <Upload className="size-4" /> Upload/Replace Logo
                <input type="file" accept="image/*" className="hidden" onChange={(event) => void uploadLogo(event)} />
              </label>
              <Button type="button" variant="ghost" size="sm" className="rounded-lg border border-zinc-200/60 bg-white text-[13px] text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:border-0 dark:bg-white/[0.02] dark:text-zinc-400 dark:hover:bg-white/[0.05] dark:hover:text-white" onClick={removeLogo} disabled={!draft.logo_url}>
                <Trash2 className="mr-1.5 size-4" /> Remove Logo
              </Button>
            </div>
          </div>
        </div>
        <label className="grid gap-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
          Store name
          <Input value={draft.name} onChange={(event) => update("name", event.target.value)} />
        </label>
        <label className="grid gap-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
          Address
          <Input value={draft.address} onChange={(event) => update("address", event.target.value)} />
        </label>
        <label className="grid gap-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
          Phone
          <Input value={draft.phone ?? ""} onChange={(event) => update("phone", event.target.value)} />
        </label>
        <label className="grid gap-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
          WhatsApp number
          <Input value={draft.whatsapp_number} onChange={(event) => update("whatsapp_number", event.target.value)} />
        </label>
      </div>
      <div className="grid gap-4 rounded-xl bg-gradient-to-b from-white to-slate-50/80 p-5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:from-white/[0.02] dark:to-white/[0.02] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] dark:ring-white/[0.05]">
        <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500">Your Store Logo Placement</div>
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
      </div>
      <div className="grid gap-4 rounded-xl bg-gradient-to-b from-white to-slate-50/80 p-5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:from-white/[0.02] dark:to-white/[0.02] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] dark:ring-white/[0.05]">
        <Toggle label="Footer visible" checked={true} onChange={() => undefined} />
        <Toggle label="Social icons visible" checked={Boolean(zones?.footer.socialIconsVisible)} onChange={(checked) => updateZones((oldZones) => ({ ...oldZones, footer: { ...oldZones.footer, socialIconsVisible: checked } }))} />
        <Toggle label="QR / Google Maps placeholder visible" checked={Boolean(zones?.footer.qrVisible)} onChange={(checked) => updateZones((oldZones) => ({ ...oldZones, footer: { ...oldZones.footer, qrVisible: checked } }))} />
        <Button type="button" variant="ghost" className="mt-2 w-full rounded-lg border border-zinc-300 bg-white font-bold text-zinc-700 shadow-sm transition-all hover:bg-zinc-100 hover:text-zinc-900 dark:border-0 dark:bg-white/[0.02] dark:text-zinc-300 dark:shadow-none dark:hover:bg-white/[0.05] dark:hover:text-white" onClick={() => saveStoreProfile(draft)}>
          Save store settings
        </Button>
      </div>
    </div>
  )
}
