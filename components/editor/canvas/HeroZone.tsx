"use client"

import { useEffect, useMemo, useState, type CSSProperties, type SyntheticEvent } from "react"

import { LogoBadge, resolveLogoUrl } from "@/components/editor/canvas/LogoBadge"
import { SelectionOutline } from "@/components/editor/canvas/SelectionOutline"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { useStoreProfile } from "@/lib/store-profile"
import { useEditorStore } from "@/lib/editor-store"
import { resolveFlyerSurfacePalette } from "@/lib/flyer/palette-resolver"
import { normalizeDateContainerSettings } from "@/lib/hero-date"
import { resolveCopy, useLang } from "@/lib/i18n"
import { BROKEN_TEMPLATE_IMAGE_URLS_KEY, getTemplateBySlug, readCachedSupabaseTemplateHeroUrl } from "@/lib/sample-templates"
import { localHeroPath, resolveEditorHeroUrl, resolveHeroFallbackUrl } from "@/lib/template-assets"
import { cn } from "@/lib/utils"
import type { FlyerZones } from "@/lib/types"

type HeroFitMode = "fit" | "fill" | "crop"
const DESIGNED_HERO_SAFE_OFFSET_Y = -80

function resolveHeroFitMode(heroMode: string | undefined, explicitFit: HeroFitMode | undefined): HeroFitMode {
  if (explicitFit) return explicitFit
  return "fill"
}

function heroFontFamily(value: FlyerZones["hero"]["textFontFamily"]) {
  switch (value) {
    case "Inter":
      return "Inter, var(--font-geist-sans), Arial, sans-serif"
    case "Geist":
      return "var(--font-geist-sans), Arial, sans-serif"
    case "Poppins":
      return "Poppins, var(--font-geist-sans), Arial, sans-serif"
    case "system":
    default:
      return "var(--font-geist-sans), Arial, sans-serif"
  }
}

function heroOverlayTextStyle(hero: FlyerZones["hero"]): CSSProperties {
  return {
    color: hero.textColor,
    fontFamily: heroFontFamily(hero.textFontFamily),
    fontWeight: hero.textFontWeight,
    letterSpacing: `${hero.textLetterSpacing ?? 0}px`,
    textAlign: hero.textAlign,
    textShadow: (hero.textShadow ?? true) ? "0 3px 14px rgba(0, 0, 0, 0.38)" : "none",
  }
}

function isTemplateManagedHeroSrc(url: string | null | undefined): boolean {
  if (!url) return true
  return url.startsWith("/templates/hero/") || url.includes("/storage/v1/object/public/header-images/") || url.includes("image.pollinations.ai/prompt/")
}

function recordBrokenTemplateImage(slug: string, url: string | null | undefined, reason: string) {
  if (typeof window === "undefined" || !url) return
  try {
    const parsed = JSON.parse(localStorage.getItem(BROKEN_TEMPLATE_IMAGE_URLS_KEY) ?? "[]")
    const current = Array.isArray(parsed) ? parsed : []
    const next = [
      ...current.filter((row) => !(row && row.slug === slug && row.url === url && row.reason === reason)),
      { slug, url, reason, recorded_at: new Date().toISOString() },
    ].slice(-100)
    localStorage.setItem(BROKEN_TEMPLATE_IMAGE_URLS_KEY, JSON.stringify(next))
  } catch {
    // Diagnostics only; the editor fallback chain should continue even if storage is unavailable.
  }
}

function copyText(value: unknown) {
  return typeof value === "string" ? value : ""
}

export function HeroZone() {
  const [hovered, setHovered] = useState(false)
  const [dateModalOpen, setDateModalOpen] = useState(false)
  const [dateDraft, setDateDraft] = useState("")
  const [heroNaturalSize, setHeroNaturalSize] = useState<{ width: number; height: number } | null>(null)
  const profile = useStoreProfile()
  const zones = useEditorStore((state) => state.zones)
  const hero = useEditorStore((state) => state.zones?.hero)
  const copyOverrides = useEditorStore((state) => state.zones?.copyOverrides)
  const templateSlug = useEditorStore((state) => state.zones?.templateSlug)
  const storeOverrides = useEditorStore((state) => state.zones?.store_overrides)
  const selectedElement = useEditorStore((state) => state.selectedElement)
  const selectElement = useEditorStore((state) => state.selectElement)
  const updateZones = useEditorStore((state) => state.updateZones)
  const lang = useLang()
  const template = templateSlug ? getTemplateBySlug(templateSlug) : null
  const surfacePalette = useMemo(() => (zones ? resolveFlyerSurfacePalette(zones, template) : null), [zones, template])
  const heroBackgroundImage = hero?.backgroundImage ?? null
  const cachedSupabaseHeroUrl =
    templateSlug && isTemplateManagedHeroSrc(heroBackgroundImage)
      ? readCachedSupabaseTemplateHeroUrl(templateSlug)
      : null
  const resolvedHeroBackgroundImage = cachedSupabaseHeroUrl ?? heroBackgroundImage
  const [heroSrc, setHeroSrc] = useState(resolvedHeroBackgroundImage)

  useEffect(() => {
    setHeroSrc(resolvedHeroBackgroundImage)
  }, [resolvedHeroBackgroundImage])

  useEffect(() => {
    setHeroNaturalSize(null)
  }, [heroSrc])

  useEffect(() => {
    if (!templateSlug || !isTemplateManagedHeroSrc(heroBackgroundImage)) return
    const cachedHeroUrl = readCachedSupabaseTemplateHeroUrl(templateSlug)
    if (cachedHeroUrl) setHeroSrc(cachedHeroUrl)
  }, [heroBackgroundImage, templateSlug])

  if (!hero) return null

  function copyValue(key: "hero.headline" | "hero.subheadline" | "hero.offerDate", fallback?: string | null) {
    const overrideKey = `${lang}:${key}`
    const hasOverride = Boolean(copyOverrides && Object.prototype.hasOwnProperty.call(copyOverrides, overrideKey))
    const resolved = copyText(resolveCopy(template, copyOverrides, lang, key))
    return hasOverride ? resolved : resolved || copyText(fallback)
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
  const offerDate = (copyText(dateContainer.text) || copyValue("hero.offerDate", hero.offerDate)).trim()
  const heroFallbackUrl = resolveHeroFallbackUrl(template?.hero_source)
  const templatePreviewFallbackUrl =
    template?.preview_image_url && template.preview_image_url !== heroSrc
      ? template.preview_image_url
      : null
  const templateLocalFallbackUrl =
    template?.hero_source?.kind === "local" && localHeroPath(template.hero_source.slug, template.language ?? "en") !== heroSrc
      ? localHeroPath(template.hero_source.slug, template.language ?? "en")
      : null
  const overlayDarkness = heroMode === "designed_image" ? 0 : hero.overlayDarkness
  // Hero image placement: fit/fill/crop + manual zoom and offset. Image stays clipped by the
  // section's overflow-hidden. These values drive both the editor canvas and the export capture.
  const heroFit = resolveHeroFitMode(heroMode, hero.hero_image_fit)
  const isDesignedHero = heroMode === "designed_image"
  const isContainFit = heroFit === "fit" && !isDesignedHero
  const heroScale = isContainFit ? 1 : (hero.hero_image_scale ?? 100) / 100
  const heroOffsetX = isContainFit ? 0 : hero.hero_image_offset_x ?? 0
  const heroOffsetY = isContainFit ? 0 : hero.hero_image_offset_y ?? (isDesignedHero ? DESIGNED_HERO_SAFE_OFFSET_Y : 0)
  const logoPosition = hero.logo_position ?? hero.logoPosition ?? "top-left"
  const logoPositionXY = hero.logo_position_xy
  const logoSize = hero.logo_size ?? hero.logoSize ?? "medium"
  const logoPositionClass =
    logoPosition === "top-center"
      ? "left-1/2 top-6 -translate-x-1/2"
      : logoPosition === "top-right"
        ? "right-6 top-6"
        : "left-6 top-6"
  const logoPositionStyle = logoPositionXY
    ? {
        left: `${logoPositionXY.x}%`,
        top: `${logoPositionXY.y}%`,
        transform: `translate(-${logoPositionXY.x}%, -${logoPositionXY.y}%)`,
      }
    : undefined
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
  const overlayTextStyle = heroOverlayTextStyle(hero)

  function saveDateDraft() {
    updateZones((oldZones) => {
      const nextDate = {
        ...normalizeDateContainerSettings(oldZones.hero.date_container, oldZones.hero),
        enabled: Boolean(dateDraft.trim()),
        // Inline canvas edits act as a manual custom label override.
        mode: "custom" as const,
        text_override: dateDraft,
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
    setHeroNaturalSize(null)
    recordBrokenTemplateImage(template?.slug ?? templateSlug ?? "unknown-template", heroSrc, "editor-hero-image-error")

    if (templatePreviewFallbackUrl) {
      console.error(`Hero image failed for ${template?.slug ?? templateSlug ?? "unknown-template"}; trying Supabase preview image.`)
      setHeroSrc(templatePreviewFallbackUrl)
      return
    }

    if (templateLocalFallbackUrl) {
      console.error(`Hero image failed for ${template?.slug ?? templateSlug ?? "unknown-template"}; trying local fallback image.`)
      setHeroSrc(templateLocalFallbackUrl)
      return
    }

    if (heroFallbackUrl && heroSrc !== heroFallbackUrl) {
      console.error(`Missing local hero image for ${template?.slug ?? templateSlug ?? "unknown-template"}; falling back to Pollinations.`)
      setHeroSrc(heroFallbackUrl)
      return
    }

    setHeroSrc(null)
  }

  function handleHeroLoad(event: SyntheticEvent<HTMLImageElement>) {
    const { naturalWidth, naturalHeight } = event.currentTarget
    setHeroNaturalSize(naturalWidth > 0 && naturalHeight > 0 ? { width: naturalWidth, height: naturalHeight } : null)
  }

  const heroResolutionLabel = heroNaturalSize ? `${heroNaturalSize.width} × ${heroNaturalSize.height} px` : null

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
        <img
          src={resolveEditorHeroUrl(heroSrc) ?? heroSrc}
          alt=""
          data-testid="hero-image"
          data-export-inline="true"
          data-export-src={heroSrc}
          data-hero-fit-mode={heroFit}
          className="absolute inset-0 h-full w-full"
          style={{
            objectFit: isContainFit ? "contain" : "cover",
            objectPosition: `${50 + heroOffsetX / 2}% ${50 + heroOffsetY / 2}%`,
            transform: `scale(${heroScale})`,
            transformOrigin: "center",
          }}
          crossOrigin="anonymous"
          loading="eager"
          decoding="async"
          onLoad={handleHeroLoad}
          onError={handleHeroError}
        />
      ) : null}
      {heroResolutionLabel ? (
        <div
          data-editor-only="true"
          data-export-ignore="true"
          data-testid="hero-resolution-label"
          className="editor-chrome pointer-events-none absolute bottom-3 right-3 z-30 rounded-full bg-slate-950/78 px-2.5 py-1 text-[11px] font-semibold leading-none text-white shadow-sm backdrop-blur"
        >
          {heroResolutionLabel}
        </div>
      ) : null}
      {heroResolutionLabel && selectedElement.type === "hero" ? (
        <div
          data-editor-only="true"
          data-export-ignore="true"
          data-testid="hero-resolution-selected-chip"
          className="editor-chrome pointer-events-none absolute right-3 top-3 z-30 rounded-full border border-white/35 bg-white/90 px-3 py-1 text-[11px] font-bold leading-none text-slate-900 shadow-sm backdrop-blur"
        >
          Hero image: {heroResolutionLabel}
        </div>
      ) : null}
      {overlayDarkness > 0 ? <div className="absolute inset-0" style={{ background: `rgba(0, 0, 0, ${overlayDarkness})` }} /> : null}
      {showLogoPlaceholder ? (
        <button
          type="button"
          data-testid="hero-logo-badge"
          data-position={logoPositionXY ? "custom" : logoPosition}
          className={cn(
            "absolute z-10",
            !logoPositionXY && logoPositionClass
          )}
          style={logoPositionStyle}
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
            style={overlayTextStyle}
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
            style={overlayTextStyle}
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
            // Default to the resolved flyer palette; user-picked colors win once set.
            background: dateContainer.background_color_override
              ? dateContainer.background_color
              : surfacePalette?.dateBadgeBackground ?? dateContainer.background_color,
            color: dateContainer.text_color_override
              ? dateContainer.text_color
              : surfacePalette?.dateBadgeText ?? dateContainer.text_color,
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
      <SelectionOutline label="Hero" active={selectedElement.type === "hero"} hovered={hovered} className="border-b-0" />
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

export const __heroZoneTestUtils = {
  resolveHeroFitMode,
  heroOverlayTextStyle,
}
