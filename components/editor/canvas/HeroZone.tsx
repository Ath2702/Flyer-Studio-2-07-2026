"use client"

import { useEffect, useState } from "react"

import { LogoBadge, resolveLogoUrl } from "@/components/editor/canvas/LogoBadge"
import { SelectionOutline } from "@/components/editor/canvas/SelectionOutline"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { useStoreProfile } from "@/lib/store-profile"
import { useEditorStore } from "@/lib/editor-store"
import { normalizeDateContainerSettings } from "@/lib/hero-date"
import { resolveCopy, useLang } from "@/lib/i18n"
import { getTemplateBySlug } from "@/lib/sample-templates"
import { resolveHeroFallbackUrl } from "@/lib/template-assets"
import { cn } from "@/lib/utils"

export function HeroZone() {
  const [hovered, setHovered] = useState(false)
  const [dateModalOpen, setDateModalOpen] = useState(false)
  const [dateDraft, setDateDraft] = useState("")
  const profile = useStoreProfile()
  const hero = useEditorStore((state) => state.zones?.hero)
  const copyOverrides = useEditorStore((state) => state.zones?.copyOverrides)
  const templateSlug = useEditorStore((state) => state.zones?.templateSlug)
  const storeOverrides = useEditorStore((state) => state.zones?.store_overrides)
  const selectedElement = useEditorStore((state) => state.selectedElement)
  const selectElement = useEditorStore((state) => state.selectElement)
  const updateZones = useEditorStore((state) => state.updateZones)
  const lang = useLang()
  const template = templateSlug ? getTemplateBySlug(templateSlug) : null
  const [heroSrc, setHeroSrc] = useState(hero?.backgroundImage ?? null)

  useEffect(() => {
    setHeroSrc(hero?.backgroundImage ?? null)
  }, [hero?.backgroundImage])

  if (!hero) return null

  function copyValue(key: "hero.headline" | "hero.subheadline" | "hero.offerDate", fallback: string) {
    const overrideKey = `${lang}:${key}`
    const hasOverride = Boolean(copyOverrides && Object.prototype.hasOwnProperty.call(copyOverrides, overrideKey))
    const resolved = resolveCopy(template, copyOverrides, lang, key)
    return hasOverride ? resolved : resolved || fallback
  }

  const heroMode = hero.hero_mode ?? template?.hero_mode ?? "editable_overlay"
  const showHeadlineOverlay = hero.show_headline_overlay ?? template?.show_headline_overlay ?? heroMode === "editable_overlay"
  const showSubheadlineOverlay = hero.show_subheadline_overlay ?? template?.show_subheadline_overlay ?? heroMode === "editable_overlay"
  const dateContainer = normalizeDateContainerSettings(hero.date_container, {
    show_date_badge: hero.show_date_badge ?? template?.show_date_badge ?? heroMode === "editable_overlay",
    dateBadgeVisible: hero.dateBadgeVisible,
    offerDate: copyValue("hero.offerDate", hero.offerDate),
    dateBadgeColor: hero.dateBadgeColor,
  })
  const showDateBadge = dateContainer.enabled
  const showLogoPlaceholder = hero.show_logo_placeholder ?? hero.logoVisible
  const headline = copyValue("hero.headline", hero.headline).trim()
  const subheadline = copyValue("hero.subheadline", hero.subheadline).trim()
  const offerDate = (dateContainer.text || copyValue("hero.offerDate", hero.offerDate)).trim()
  const heroFallbackUrl = resolveHeroFallbackUrl(template?.hero_source)
  const overlayDarkness = heroMode === "designed_image" ? 0 : hero.overlayDarkness
  const logoPosition = hero.logo_position ?? hero.logoPosition ?? "top-left"
  const logoSize = hero.logo_size ?? hero.logoSize ?? "medium"
  const logoPositionClass =
    logoPosition === "top-center"
      ? "left-1/2 top-6 -translate-x-1/2"
      : logoPosition === "top-right"
        ? "right-6 top-6"
        : "left-6 top-6"
  const logoUrl = resolveLogoUrl({
    overrideLogoUrl: storeOverrides?.logo_url,
    profileLogoUrl: profile.logo_url,
  })
  const datePositionClass =
    dateContainer.position === "bottom-left"
      ? "bottom-6 left-6"
      : dateContainer.position === "bottom-right"
        ? "bottom-6 right-6"
        : dateContainer.position === "top-right"
          ? "right-6 top-6"
          : "bottom-6 left-1/2 -translate-x-1/2"

  function saveDateDraft() {
    updateZones((oldZones) => {
      const nextDate = {
        ...normalizeDateContainerSettings(oldZones.hero.date_container, oldZones.hero),
        enabled: Boolean(dateDraft.trim()),
        text: dateDraft,
      }
      return {
        ...oldZones,
        copyOverrides: {
          ...oldZones.copyOverrides,
          [`${lang}:hero.offerDate`]: dateDraft,
        },
        hero: {
          ...oldZones.hero,
          show_date_badge: nextDate.enabled,
          dateBadgeVisible: nextDate.enabled,
          offerDate: dateDraft,
          date_container: nextDate,
        },
      }
    })
    setDateModalOpen(false)
  }

  function handleHeroError() {
    if (heroFallbackUrl && heroSrc !== heroFallbackUrl) {
      console.error(`Missing local hero image for ${template?.slug ?? templateSlug ?? "unknown-template"}; falling back to Pollinations.`)
      setHeroSrc(heroFallbackUrl)
      return
    }

    setHeroSrc(null)
  }

  return (
    <section
      data-testid="zone-hero"
      className="relative h-full min-h-0 overflow-hidden bg-slate-950"
      onClick={(event) => {
        event.stopPropagation()
        selectElement({ type: "hero" })
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_18%_24%,rgba(255,215,0,.9),transparent_18%),radial-gradient(circle_at_82%_20%,rgba(237,22,72,.72),transparent_24%),radial-gradient(circle_at_66%_74%,rgba(22,163,74,.55),transparent_24%),linear-gradient(135deg,#ED1648_0%,#6b102a_48%,#063f32_100%)]" />
      {heroSrc ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img src={heroSrc} alt="" className="absolute inset-0 h-full w-full object-cover" crossOrigin="anonymous" loading="eager" fetchPriority="high" onError={handleHeroError} />
      ) : null}
      {overlayDarkness > 0 ? <div className="absolute inset-0" style={{ background: `rgba(0, 0, 0, ${overlayDarkness})` }} /> : null}
      {showLogoPlaceholder ? (
        <button
          type="button"
          data-testid="hero-logo-badge"
          data-position={logoPosition}
          className={cn(
            "absolute z-10",
            logoPositionClass
          )}
          onClick={(event) => {
            event.stopPropagation()
            selectElement({ type: "footer" })
          }}
        >
          <LogoBadge logo_url={logoUrl} alt="Store logo" size={logoSize} variant="hero" show_placeholder />
        </button>
      ) : null}
      <div
        className={cn("relative z-10 flex h-full min-h-0 flex-col justify-end gap-3 p-8 pt-24", hero.textAlign === "center" && "items-center text-center", hero.textAlign === "right" && "items-end text-right")}
        style={{ color: hero.textColor }}
      >
        {showHeadlineOverlay && headline ? (
          <button
            type="button"
            data-testid="hero-headline"
            className={cn("max-w-[620px] text-left font-black leading-none tracking-normal", hero.textSize === "small" && "text-3xl", hero.textSize === "medium" && "text-4xl", hero.textSize === "large" && "text-5xl")}
            onClick={(event) => {
              event.stopPropagation()
              selectElement({ type: "text", elementId: "hero.headline" })
            }}
          >
            {headline}
          </button>
        ) : null}
        {showSubheadlineOverlay && subheadline ? (
          <button
            type="button"
            data-testid="hero-subheadline"
            className="max-w-[540px] text-left text-lg font-semibold leading-snug text-white/90"
            onClick={(event) => {
              event.stopPropagation()
              selectElement({ type: "text", elementId: "hero.subheadline" })
            }}
          >
            {subheadline}
          </button>
        ) : null}
      </div>
      {showDateBadge && offerDate ? (
        <button
          type="button"
          data-testid="hero-offer-date"
          className={cn("absolute z-20 w-fit px-4 py-2 font-black shadow-sm", datePositionClass)}
          style={{
            background: dateContainer.background_color,
            color: dateContainer.text_color,
            borderRadius: dateContainer.radius,
            opacity: dateContainer.opacity,
            fontSize: dateContainer.font_size,
          }}
          onClick={(event) => {
            event.stopPropagation()
            selectElement({ type: "text", elementId: "hero.offerDate" })
            setDateDraft(offerDate)
            setDateModalOpen(true)
          }}
        >
          {offerDate}
        </button>
      ) : null}
      <SelectionOutline label="Hero" active={selectedElement.type === "hero"} hovered={hovered} />
      {selectedElement.type === "text" && selectedElement.elementId.startsWith("hero") ? <SelectionOutline label="Text" active className="inset-6" /> : null}
      <Dialog open={dateModalOpen} onOpenChange={setDateModalOpen}>
        <DialogContent data-testid="edit-date-modal" className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Date Range</DialogTitle>
          </DialogHeader>
          <label className="grid gap-2 text-sm font-medium">
            Date Text
            <Input aria-label="Edit date range text" value={dateDraft} onChange={(event) => setDateDraft(event.target.value)} />
          </label>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDateModalOpen(false)}>Cancel</Button>
            <Button type="button" onClick={saveDateDraft}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}
