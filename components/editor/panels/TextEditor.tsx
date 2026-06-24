"use client"

import { ColorField } from "@/components/editor/controls/ColorField"
import { LanguageSwitcher } from "@/components/editor/LanguageSwitcher"
import { LabeledSlider } from "@/components/editor/controls/LabeledSlider"
import { SegmentedToggle } from "@/components/editor/controls/SegmentedToggle"
import { Toggle } from "@/components/editor/controls/Toggle"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useEditorStore } from "@/lib/editor-store"
import { DEFAULT_DATE_CONTAINER_SETTINGS, normalizeDateContainerSettings } from "@/lib/hero-date"
import { resolveCopy, useLang } from "@/lib/i18n"
import { getTemplateBySlug, sampleTemplates } from "@/lib/sample-templates"
import type { FlyerZones } from "@/lib/types"

type HeroTextStylePatch = Pick<FlyerZones["hero"], "textFontFamily" | "textFontWeight" | "textLetterSpacing" | "textShadow">

export function TextEditor() {
  const zones = useEditorStore((state) => state.zones)
  const selectedElement = useEditorStore((state) => state.selectedElement)
  const updateZones = useEditorStore((state) => state.updateZones)
  const lang = useLang()
  const template = zones?.templateSlug ? getTemplateBySlug(zones.templateSlug) : sampleTemplates[0]
  const heroMode = zones?.hero.hero_mode ?? template?.hero_mode ?? "editable_overlay"
  const showHeadlineOverlay = zones?.hero.show_headline_overlay ?? template?.show_headline_overlay ?? heroMode === "editable_overlay"
  const showSubheadlineOverlay = zones?.hero.show_subheadline_overlay ?? template?.show_subheadline_overlay ?? heroMode === "editable_overlay"
  const showDateBadge = zones?.hero.show_date_badge ?? template?.show_date_badge ?? heroMode === "editable_overlay"
  const dateContainer = normalizeDateContainerSettings(zones?.hero.date_container, {
    show_date_badge: showDateBadge,
    dateBadgeVisible: zones?.hero.dateBadgeVisible,
    offerDate: zones?.hero.offerDate,
    dateBadgeColor: zones?.hero.dateBadgeColor,
  })
  const showHeadlineInput = heroMode === "editable_overlay" || showHeadlineOverlay
  const showSubheadlineInput = heroMode === "editable_overlay" || showSubheadlineOverlay
  const hasEditableHeroOverlay = showHeadlineInput || showSubheadlineInput
  const fontFamily = zones?.hero.textFontFamily ?? "system"
  const fontWeight = zones?.hero.textFontWeight ?? "900"
  const letterSpacing = zones?.hero.textLetterSpacing ?? 0
  const shadow = zones?.hero.textShadow ?? true

  function copyValue(key: "hero.headline" | "hero.subheadline" | "hero.offerDate", fallback: string) {
    const overrideKey = `${lang}:${key}`
    const hasOverride = Boolean(zones?.copyOverrides && Object.prototype.hasOwnProperty.call(zones.copyOverrides, overrideKey))
    const resolved = resolveCopy(template, zones?.copyOverrides, lang, key)
    return hasOverride ? resolved : resolved || fallback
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

  function clearCopy(key: "hero.headline" | "hero.subheadline") {
    updateCopy(key, "")
  }

  function updateHeroFlag(key: "show_headline_overlay" | "show_subheadline_overlay", value: boolean) {
    updateZones((oldZones) => ({
      ...oldZones,
      hero: {
        ...oldZones.hero,
        [key]: value,
      },
    }))
  }

  function updateHeroTextStyle(patch: Partial<HeroTextStylePatch>) {
    updateZones((oldZones) => ({
      ...oldZones,
      hero: {
        ...oldZones.hero,
        ...patch,
      },
    }))
  }

  function updateDateContainer(patch: Partial<typeof dateContainer>) {
    updateZones((oldZones) => {
      const current = normalizeDateContainerSettings(oldZones.hero.date_container, oldZones.hero)
      const nextDate = { ...current, ...patch }
      const nextCopyOverrides = "text" in patch
        ? {
            ...oldZones.copyOverrides,
            [`${lang}:hero.offerDate`]: nextDate.text,
          }
        : oldZones.copyOverrides

      return {
        ...oldZones,
        copyOverrides: nextCopyOverrides,
        hero: {
          ...oldZones.hero,
          show_date_badge: nextDate.enabled,
          dateBadgeVisible: nextDate.enabled,
          dateBadgeColor: nextDate.background_color,
          offerDate: nextDate.text,
          date_container: nextDate,
        },
      }
    })
  }

  function resetTemplateCopy() {
    updateZones((oldZones) => {
      const nextOverrides = { ...oldZones.copyOverrides }
      delete nextOverrides[`${lang}:hero.headline`]
      delete nextOverrides[`${lang}:hero.subheadline`]
      delete nextOverrides[`${lang}:hero.offerDate`]

      return {
        ...oldZones,
        copyOverrides: nextOverrides,
        hero: {
          ...oldZones.hero,
          headline: template?.defaultCopy.en["hero.headline"] ?? oldZones.hero.headline,
          subheadline: template?.defaultCopy.en["hero.subheadline"] ?? oldZones.hero.subheadline,
          offerDate: template?.defaultCopy.en["hero.offerDate"] ?? oldZones.hero.offerDate,
          date_container: {
            ...normalizeDateContainerSettings(oldZones.hero.date_container, oldZones.hero),
            text: template?.defaultCopy.en["hero.offerDate"] ?? oldZones.hero.offerDate,
          },
        },
      }
    })
  }

  return (
    <div data-editor-panel="text" data-testid="panel-text" className="grid gap-6 p-5">
      <header className="flex items-start justify-between gap-3">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500">Text</div>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-zinc-900 dark:text-white">{selectedElement.type === "text" ? "Selected text" : "Hero copy"}</h2>
        </div>
        <LanguageSwitcher />
      </header>

      <div className="grid gap-5 rounded-xl bg-gradient-to-b from-white to-slate-50/80 p-5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:from-white/[0.02] dark:to-white/[0.02] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] dark:ring-white/[0.05]">
        <div className="grid gap-1">
          <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500">Date badge</div>
          <p className="-mt-1 text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">Turn the flyer date badge on or off, then edit its text and style.</p>
        </div>
        <Toggle label="Date badge" checked={dateContainer.enabled} onChange={(enabled) => updateDateContainer({ enabled })} />
        {dateContainer.enabled ? (
          <>
            <label className="grid gap-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Date text
              <Input
                aria-label="Date text"
                placeholder="e.g. Valid till Sunday"
                value={dateContainer.text}
                onChange={(event) => updateDateContainer({ text: event.target.value })}
              />
            </label>
            <div className="grid gap-4 rounded-xl border border-zinc-200 bg-white p-4 shadow-inner dark:border-white/[0.05] dark:bg-black/20">
              <label className="grid gap-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Date position
                <Select value={dateContainer.position} onValueChange={(position: any) => updateDateContainer({ position })}>
                  <SelectTrigger data-testid="date-position-trigger" className="h-9 w-full border-slate-200 bg-white text-slate-900 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)] hover:bg-slate-50 focus:border-slate-400 focus:ring-slate-400 dark:border-white/10 dark:bg-black/40 dark:text-white dark:hover:bg-black/60 dark:focus:ring-white/20">
                    <SelectValue placeholder="Select position" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="bottom-center">Bottom Center</SelectItem>
                    <SelectItem value="bottom-left">Bottom Left</SelectItem>
                    <SelectItem value="bottom-right">Bottom Right</SelectItem>
                    <SelectItem value="top-right">Top Right</SelectItem>
                  </SelectContent>
                </Select>
              </label>
              <ColorField label="Background color" value={dateContainer.background_color} onChange={(background_color) => updateDateContainer({ background_color })} />
              <ColorField label="Text color" value={dateContainer.text_color} onChange={(text_color) => updateDateContainer({ text_color })} />
              <LabeledSlider
                label="Radius"
                min={0}
                max={999}
                value={dateContainer.radius}
                suffix="px"
                testId="slider-date-radius"
                resetValue={DEFAULT_DATE_CONTAINER_SETTINGS.radius}
                resetTestId="reset-date-radius"
                onReset={() => updateDateContainer({ radius: DEFAULT_DATE_CONTAINER_SETTINGS.radius })}
                onChange={(radius) => updateDateContainer({ radius })}
              />
              <LabeledSlider
                label="Opacity"
                min={0.2}
                max={1}
                step={0.05}
                value={dateContainer.opacity}
                testId="slider-date-opacity"
                resetValue={DEFAULT_DATE_CONTAINER_SETTINGS.opacity}
                resetTestId="reset-date-opacity"
                onReset={() => updateDateContainer({ opacity: DEFAULT_DATE_CONTAINER_SETTINGS.opacity })}
                onChange={(opacity) => updateDateContainer({ opacity })}
              />
              <LabeledSlider
                label="Font size"
                min={10}
                max={28}
                value={dateContainer.font_size}
                suffix="px"
                testId="slider-date-font-size"
                resetValue={DEFAULT_DATE_CONTAINER_SETTINGS.font_size}
                resetTestId="reset-date-font-size"
                onReset={() => updateDateContainer({ font_size: DEFAULT_DATE_CONTAINER_SETTINGS.font_size })}
                onChange={(font_size) => updateDateContainer({ font_size })}
              />
            </div>
          </>
        ) : (
          <p className="rounded-lg border border-dashed border-zinc-300 bg-white p-3 text-[11px] font-medium text-zinc-500 dark:border-white/10 dark:bg-white/[0.01]">
            Turn on Date badge to edit date style.
          </p>
        )}
      </div>

      <div className="grid gap-5 rounded-xl bg-gradient-to-b from-white to-slate-50/80 p-5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:from-white/[0.02] dark:to-white/[0.02] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] dark:ring-white/[0.05]">
        {heroMode === "designed_image" ? (
          <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-600 shadow-sm dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-400 dark:shadow-[inset_0_1px_0_rgba(245,158,11,0.1)]">
            This hero image already contains designed text. Font controls apply only to editable overlays.
          </p>
        ) : null}
        {heroMode === "designed_image" ? (
          <div className="grid gap-2">
            <Toggle label="Enable headline overlay" checked={showHeadlineOverlay} onChange={(checked) => updateHeroFlag("show_headline_overlay", checked)} />
            <Toggle label="Enable subheadline overlay" checked={showSubheadlineOverlay} onChange={(checked) => updateHeroFlag("show_subheadline_overlay", checked)} />
          </div>
        ) : null}
        {showHeadlineInput ? (
          <label className="grid gap-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
            Headline
            <Input value={copyValue("hero.headline", zones?.hero.headline ?? "")} onChange={(event) => updateCopy("hero.headline", event.target.value)} />
          </label>
        ) : null}
        {showSubheadlineInput ? (
          <label className="grid gap-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
            Subheadline
            <Input value={copyValue("hero.subheadline", zones?.hero.subheadline ?? "")} onChange={(event) => updateCopy("hero.subheadline", event.target.value)} />
          </label>
        ) : null}
        <label className="grid gap-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
          Footer terms
          <Input value={zones?.footer.customTermsText ?? ""} onChange={(event) => updateZones((oldZones) => ({ ...oldZones, footer: { ...oldZones.footer, customTermsText: event.target.value } }))} />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <Button type="button" variant="ghost" className="rounded-lg border border-slate-200/60 bg-white font-medium text-slate-600 transition-all hover:bg-slate-50 hover:text-slate-900 shadow-sm hover:shadow-md dark:border-0 dark:bg-white/[0.02] dark:text-zinc-300 dark:hover:bg-white/[0.05] dark:hover:text-white" onClick={() => clearCopy("hero.headline")}>
            Clear headline
          </Button>
          <Button type="button" variant="ghost" className="rounded-lg border border-slate-200/60 bg-white font-medium text-slate-600 transition-all hover:bg-slate-50 hover:text-slate-900 shadow-sm hover:shadow-md dark:border-0 dark:bg-white/[0.02] dark:text-zinc-300 dark:hover:bg-white/[0.05] dark:hover:text-white" onClick={() => clearCopy("hero.subheadline")}>
            Clear subheadline
          </Button>
          <Button type="button" variant="ghost" className="col-span-2 rounded-lg border border-slate-200/60 bg-white font-medium text-slate-600 transition-all hover:bg-slate-50 hover:text-slate-900 shadow-sm hover:shadow-md dark:border-0 dark:bg-white/[0.02] dark:text-zinc-300 dark:hover:bg-white/[0.05] dark:hover:text-white" onClick={resetTemplateCopy}>
            Reset template copy
          </Button>
        </div>
      </div>

      {hasEditableHeroOverlay ? (
        <div className="grid gap-4 rounded-xl bg-gradient-to-b from-white to-slate-50/80 p-5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:from-white/[0.02] dark:to-white/[0.02] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] dark:ring-white/[0.05]">
          <SegmentedToggle
            label="Font family"
            value={fontFamily}
            options={[
              { label: "System", value: "system" },
              { label: "Inter", value: "Inter" },
              { label: "Geist", value: "Geist" },
              { label: "Poppins", value: "Poppins" },
            ]}
            onChange={(textFontFamily) => updateHeroTextStyle({ textFontFamily })}
          />
          <SegmentedToggle label="Font size" value={zones?.hero.textSize ?? "large"} options={[{ label: "Small", value: "small" }, { label: "Medium", value: "medium" }, { label: "Large", value: "large" }]} onChange={(value) => updateZones((oldZones) => ({ ...oldZones, hero: { ...oldZones.hero, textSize: value } }))} />
          <SegmentedToggle
            label="Weight"
            value={fontWeight}
            options={[
              { label: "500", value: "500" },
              { label: "700", value: "700" },
              { label: "900", value: "900" },
            ]}
            onChange={(textFontWeight) => updateHeroTextStyle({ textFontWeight })}
          />
          <ColorField label="Text color" value={zones?.hero.textColor ?? "#ffffff"} onChange={(value) => updateZones((oldZones) => ({ ...oldZones, hero: { ...oldZones.hero, textColor: value } }))} />
          <SegmentedToggle label="Alignment" value={zones?.hero.textAlign ?? "left"} options={[{ label: "Left", value: "left" }, { label: "Center", value: "center" }, { label: "Right", value: "right" }]} onChange={(value) => updateZones((oldZones) => ({ ...oldZones, hero: { ...oldZones.hero, textAlign: value } }))} />
          <LabeledSlider label="Letter spacing" min={0} max={8} value={letterSpacing} suffix="px" testId="slider-letter-spacing" onChange={(textLetterSpacing) => updateHeroTextStyle({ textLetterSpacing })} />
          <Toggle label="Text shadow" checked={shadow} onChange={(textShadow) => updateHeroTextStyle({ textShadow })} />
        </div>
      ) : null}
    </div>
  )
}
