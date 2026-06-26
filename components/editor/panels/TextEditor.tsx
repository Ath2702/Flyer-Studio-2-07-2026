"use client"

import { useState } from "react"
import { CalendarDays, ScrollText } from "lucide-react"

import { ColorField } from "@/components/editor/controls/ColorField"
import { LanguageSwitcher } from "@/components/editor/LanguageSwitcher"
import { LabeledSlider } from "@/components/editor/controls/LabeledSlider"
import { PanelAccentLabel } from "@/components/editor/controls/PanelAccentLabel"
import { SegmentedToggle } from "@/components/editor/controls/SegmentedToggle"
import { Toggle } from "@/components/editor/controls/Toggle"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useEditorStore } from "@/lib/editor-store"
import {
  DEFAULT_DATE_CONTAINER_SETTINGS,
  normalizeDateContainerSettings,
  resolveDateBadgeText,
  resolvePresetRange,
  toISODate,
} from "@/lib/hero-date"
import { resolveCopy, useLang } from "@/lib/i18n"
import { getTemplateBySlug, sampleTemplates } from "@/lib/sample-templates"
import type { DateContainerSettings, FlyerZones } from "@/lib/types"

// Quick selector value that flattens preset + range into one control.
type DateTypeOption = "today" | "weekend" | "week" | "range"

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
  const [advancedDateOpen, setAdvancedDateOpen] = useState(false)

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

  // Commit structured date controls, keeping the rendered `text` in sync so old
  // flyers and export (which read `text`) stay correct.
  function commitDate(patch: Partial<DateContainerSettings>) {
    const next = { ...dateContainer, ...patch }
    updateDateContainer({ ...patch, text: resolveDateBadgeText(next) })
  }

  function selectDateType(type: DateTypeOption) {
    if (type === "range") {
      const today = new Date()
      const weekLater = new Date()
      weekLater.setDate(today.getDate() + 6)
      commitDate({
        mode: "range",
        start_date: dateContainer.start_date ?? toISODate(today),
        end_date: dateContainer.end_date ?? toISODate(weekLater),
        text_override: "",
      })
      return
    }
    const range = resolvePresetRange(type)
    commitDate({ mode: "preset", preset: type, start_date: range.start, end_date: range.end, text_override: "" })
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
    <div data-editor-panel="text" data-testid="panel-text" className="grid gap-4 p-4">
      <header className="flex items-start justify-between gap-3">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Text</div>
          <h2 className="mt-1 text-lg font-bold">{selectedElement.type === "text" ? "Selected text" : "Hero copy"}</h2>
        </div>
        <LanguageSwitcher />
      </header>

      <Card className="gap-4 rounded-lg p-4">
        <div className="grid gap-1">
          <PanelAccentLabel icon={CalendarDays} testId="date-badge-title">Date badge</PanelAccentLabel>
          <p className="text-xs leading-5 text-muted-foreground">Turn the flyer date badge on or off, then edit its text and style.</p>
        </div>
        <Toggle label="Date badge" checked={dateContainer.enabled} onChange={(enabled) => updateDateContainer({ enabled })} />
        {dateContainer.enabled ? (
          <>
            <div className="grid gap-2">
              <SegmentedToggle<DateTypeOption>
                label="Date range"
                value={
                  (dateContainer.mode === "range"
                    ? "range"
                    : dateContainer.mode === "preset"
                      ? dateContainer.preset ?? "week"
                      : "custom") as DateTypeOption
                }
                options={[
                  { label: "Today", value: "today" },
                  { label: "Weekend", value: "weekend" },
                  { label: "This week", value: "week" },
                  { label: "Custom", value: "range" },
                ]}
                testIdPrefix="date-type"
                onChange={selectDateType}
              />
              {dateContainer.mode === "range" ? (
                <div className="grid grid-cols-2 gap-2">
                  <label className="grid gap-1 text-xs font-semibold">
                    Start date
                    <Input
                      type="date"
                      aria-label="Start date"
                      value={dateContainer.start_date ?? ""}
                      onChange={(event) => commitDate({ mode: "range", start_date: event.target.value, text_override: "" })}
                    />
                  </label>
                  <label className="grid gap-1 text-xs font-semibold">
                    End date
                    <Input
                      type="date"
                      aria-label="End date"
                      value={dateContainer.end_date ?? ""}
                      onChange={(event) => commitDate({ mode: "range", end_date: event.target.value, text_override: "" })}
                    />
                  </label>
                </div>
              ) : null}
              <div
                data-testid="date-badge-preview"
                className="rounded-lg border bg-muted/30 px-3 py-2 text-xs font-semibold text-muted-foreground"
              >
                Shows: <span className="text-foreground">{resolveDateBadgeText(dateContainer) || "—"}</span>
              </div>
            </div>

            <div className="grid gap-2 rounded-lg border border-dashed p-3">
              <button
                type="button"
                className="flex items-center justify-between text-xs font-bold uppercase tracking-wide text-muted-foreground"
                aria-expanded={advancedDateOpen}
                onClick={() => setAdvancedDateOpen((open) => !open)}
              >
                Advanced custom label
                <span>{advancedDateOpen ? "Hide" : "Edit"}</span>
              </button>
              {advancedDateOpen ? (
                <label className="grid gap-1 text-sm font-medium">
                  <Input
                    aria-label="Custom date label"
                    placeholder="e.g. Valid till Sunday"
                    value={dateContainer.text_override ?? (dateContainer.mode ? "" : dateContainer.text)}
                    onChange={(event) => commitDate({ mode: "custom", text_override: event.target.value })}
                  />
                  <span className="text-[11px] font-normal text-muted-foreground">
                    Overrides the generated date. Leave empty to use the range above.
                  </span>
                </label>
              ) : null}
            </div>
            <div className="grid gap-4 rounded-lg border p-3">
              <SegmentedToggle
                label="Date position"
                value={dateContainer.position}
                options={[
                  { label: "Bottom Center", value: "bottom-center" },
                  { label: "Bottom Left", value: "bottom-left" },
                  { label: "Bottom Right", value: "bottom-right" },
                  { label: "Top Right", value: "top-right" },
                ]}
                testIdPrefix="date-position"
                onChange={(position) => updateDateContainer({ position })}
              />
              <div className="grid gap-2">
                <ColorField label="Background color" value={dateContainer.background_color} onChange={(background_color) => updateDateContainer({ background_color, background_color_override: true })} />
                <ColorField label="Text color" value={dateContainer.text_color} onChange={(text_color) => updateDateContainer({ text_color, text_color_override: true })} />
                {dateContainer.background_color_override || dateContainer.text_color_override ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 justify-self-start px-2 text-[11px]"
                    onClick={() => updateDateContainer({ background_color_override: false, text_color_override: false })}
                  >
                    Use template colors
                  </Button>
                ) : (
                  <span className="text-[11px] font-normal text-muted-foreground">Colors follow the flyer palette until you change them.</span>
                )}
              </div>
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
          <p className="rounded-lg border border-dashed bg-muted/30 p-3 text-xs font-medium text-muted-foreground">
            Turn on Date badge to edit date style.
          </p>
        )}
      </Card>

      <Card className="gap-4 rounded-lg p-4">
        {heroMode === "designed_image" ? (
          <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm font-medium leading-5 text-amber-900">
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
          <label className="grid gap-2 text-sm font-medium">
            Headline
            <Input value={copyValue("hero.headline", zones?.hero.headline ?? "")} onChange={(event) => updateCopy("hero.headline", event.target.value)} />
          </label>
        ) : null}
        {showSubheadlineInput ? (
          <label className="grid gap-2 text-sm font-medium">
            Subheadline
            <Input value={copyValue("hero.subheadline", zones?.hero.subheadline ?? "")} onChange={(event) => updateCopy("hero.subheadline", event.target.value)} />
          </label>
        ) : null}
        <label className="grid gap-2 text-sm font-medium">
          <PanelAccentLabel icon={ScrollText} testId="footer-terms-title" uppercase={false} className="text-sm">
            Footer terms
          </PanelAccentLabel>
          <Input value={zones?.footer.customTermsText ?? ""} onChange={(event) => updateZones((oldZones) => ({ ...oldZones, footer: { ...oldZones.footer, customTermsText: event.target.value } }))} />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <Button type="button" variant="outline" onClick={() => clearCopy("hero.headline")}>
            Clear headline
          </Button>
          <Button type="button" variant="outline" onClick={() => clearCopy("hero.subheadline")}>
            Clear subheadline
          </Button>
          <Button type="button" variant="outline" onClick={resetTemplateCopy}>
            Reset template copy
          </Button>
        </div>
      </Card>

      {hasEditableHeroOverlay ? (
        <Card className="gap-4 rounded-lg p-4">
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
        </Card>
      ) : null}
    </div>
  )
}
