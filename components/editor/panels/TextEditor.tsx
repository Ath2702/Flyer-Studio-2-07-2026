"use client"

import { useState } from "react"

import { ColorField } from "@/components/editor/controls/ColorField"
import { LanguageSwitcher } from "@/components/editor/LanguageSwitcher"
import { LabeledSlider } from "@/components/editor/controls/LabeledSlider"
import { SegmentedToggle } from "@/components/editor/controls/SegmentedToggle"
import { Toggle } from "@/components/editor/controls/Toggle"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useEditorStore } from "@/lib/editor-store"
import { resolveCopy, useLang } from "@/lib/i18n"
import { getTemplateBySlug, sampleTemplates } from "@/lib/sample-templates"

export function TextEditor() {
  const [fontFamily, setFontFamily] = useState("system")
  const [fontWeight, setFontWeight] = useState("800")
  const [letterSpacing, setLetterSpacing] = useState(0)
  const [shadow, setShadow] = useState(true)
  const zones = useEditorStore((state) => state.zones)
  const selectedElement = useEditorStore((state) => state.selectedElement)
  const updateZones = useEditorStore((state) => state.updateZones)
  const lang = useLang()
  const template = zones?.templateSlug ? getTemplateBySlug(zones.templateSlug) : sampleTemplates[0]

  function copyValue(key: "hero.headline" | "hero.subheadline" | "hero.offerDate", fallback: string) {
    return resolveCopy(template, zones?.copyOverrides, lang, key) || fallback
  }

  function updateCopy(key: "hero.headline" | "hero.subheadline" | "hero.offerDate", value: string) {
    updateZones((oldZones) => ({
      ...oldZones,
      copyOverrides: {
        ...oldZones.copyOverrides,
        [`${lang}:${key}`]: value,
      },
    }))
  }

  return (
    <div data-editor-panel="text" data-testid="panel-text" className="grid gap-4 p-4">
      <header className="flex items-start justify-between gap-3">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Text</div>
          <h2 className="mt-1 text-lg font-bold">{selectedElement.type === "text" ? "Selected text" : "Hero copy"}</h2>
        </div>
        <LanguageSwitcher />
      </header>
      <Card className="gap-4 rounded-lg p-4">
        <label className="grid gap-2 text-sm font-medium">
          Headline
          <Input value={copyValue("hero.headline", zones?.hero.headline ?? "")} onChange={(event) => updateCopy("hero.headline", event.target.value)} />
        </label>
        <label className="grid gap-2 text-sm font-medium">
          Subheadline
          <Input value={copyValue("hero.subheadline", zones?.hero.subheadline ?? "")} onChange={(event) => updateCopy("hero.subheadline", event.target.value)} />
        </label>
        <label className="grid gap-2 text-sm font-medium">
          Date range
          <Input value={copyValue("hero.offerDate", zones?.hero.offerDate ?? "")} onChange={(event) => updateCopy("hero.offerDate", event.target.value)} />
        </label>
        <label className="grid gap-2 text-sm font-medium">
          Footer terms
          <Input value={zones?.footer.customTermsText ?? ""} onChange={(event) => updateZones((oldZones) => ({ ...oldZones, footer: { ...oldZones.footer, customTermsText: event.target.value } }))} />
        </label>
      </Card>
      <Card className="gap-4 rounded-lg p-4">
        <SegmentedToggle label="Font family" value={fontFamily} options={[{ label: "System", value: "system" }, { label: "Inter", value: "Inter" }, { label: "Geist", value: "Geist" }, { label: "Poppins", value: "Poppins" }]} onChange={setFontFamily} />
        <SegmentedToggle label="Font size" value={zones?.hero.textSize ?? "large"} options={[{ label: "Small", value: "small" }, { label: "Medium", value: "medium" }, { label: "Large", value: "large" }]} onChange={(value) => updateZones((oldZones) => ({ ...oldZones, hero: { ...oldZones.hero, textSize: value } }))} />
        <SegmentedToggle label="Weight" value={fontWeight} options={[{ label: "500", value: "500" }, { label: "700", value: "700" }, { label: "900", value: "900" }]} onChange={setFontWeight} />
        <ColorField label="Text color" value={zones?.hero.textColor ?? "#ffffff"} onChange={(value) => updateZones((oldZones) => ({ ...oldZones, hero: { ...oldZones.hero, textColor: value } }))} />
        <SegmentedToggle label="Alignment" value={zones?.hero.textAlign ?? "left"} options={[{ label: "Left", value: "left" }, { label: "Center", value: "center" }, { label: "Right", value: "right" }]} onChange={(value) => updateZones((oldZones) => ({ ...oldZones, hero: { ...oldZones.hero, textAlign: value } }))} />
        <LabeledSlider label="Letter spacing" min={0} max={8} value={letterSpacing} suffix="px" testId="slider-letter-spacing" onChange={setLetterSpacing} />
        <Toggle label="Text shadow" checked={shadow} onChange={setShadow} />
        <Button
          type="button"
          variant="outline"
          onClick={() =>
            updateZones((oldZones) => ({
              ...(template?.defaultZones ?? sampleTemplates[0].defaultZones),
              language: oldZones.language,
              copyOverrides: oldZones.copyOverrides,
              productGrid: {
                ...(template?.defaultZones ?? sampleTemplates[0].defaultZones).productGrid,
                productIds: oldZones.productGrid.productIds,
                productCount: oldZones.productGrid.productCount,
              },
            }))
          }
        >
          Reset to template default
        </Button>
      </Card>
    </div>
  )
}
