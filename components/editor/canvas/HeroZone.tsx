"use client"

import { useEffect, useState } from "react"
import Image from "next/image"

import { SelectionOutline } from "@/components/editor/canvas/SelectionOutline"
import { APP_BRAND } from "@/lib/brand"
import { DEFAULT_LOGO_URL } from "@/lib/store-profile"
import { useEditorStore } from "@/lib/editor-store"
import { resolveCopy, useLang } from "@/lib/i18n"
import { getTemplateBySlug } from "@/lib/sample-templates"
import { resolveHeroFallbackUrl } from "@/lib/template-assets"
import { cn } from "@/lib/utils"

export function HeroZone() {
  const [hovered, setHovered] = useState(false)
  const zones = useEditorStore((state) => state.zones)
  const selectedElement = useEditorStore((state) => state.selectedElement)
  const selectElement = useEditorStore((state) => state.selectElement)
  const hero = zones?.hero
  const lang = useLang()
  const template = zones?.templateSlug ? getTemplateBySlug(zones.templateSlug) : null
  const [heroSrc, setHeroSrc] = useState(hero?.backgroundImage ?? null)

  useEffect(() => {
    setHeroSrc(hero?.backgroundImage ?? null)
  }, [hero?.backgroundImage])

  if (!hero) return null

  const headline = resolveCopy(template, zones?.copyOverrides, lang, "hero.headline") || hero.headline
  const subheadline = resolveCopy(template, zones?.copyOverrides, lang, "hero.subheadline") || hero.subheadline
  const offerDate = resolveCopy(template, zones?.copyOverrides, lang, "hero.offerDate") || hero.offerDate
  const heroFallbackUrl = resolveHeroFallbackUrl(template?.hero_source)

  function handleHeroError() {
    if (heroFallbackUrl && heroSrc !== heroFallbackUrl) {
      console.error(`Missing local hero image for ${template?.slug ?? zones?.templateSlug ?? "unknown-template"}; falling back to Pollinations.`)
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
        <img src={heroSrc} alt="" className="absolute inset-0 h-full w-full object-cover" crossOrigin="anonymous" onError={handleHeroError} />
      ) : null}
      <div className="absolute inset-0" style={{ background: `rgba(0, 0, 0, ${hero.overlayDarkness})` }} />
      {hero.logoVisible ? (
        <div className="absolute left-8 top-7 z-10 flex items-center gap-2 rounded-lg bg-white/95 px-3 py-2 text-xs font-bold text-slate-950 shadow-sm">
          <Image src={DEFAULT_LOGO_URL} alt="Store logo" width={128} height={44} className="h-8 w-28 object-contain" />
          <span>{APP_BRAND.shortName}</span>
        </div>
      ) : null}
      <div
        className={cn("relative z-10 flex h-full min-h-0 flex-col justify-end gap-3 p-8 pt-24", hero.textAlign === "center" && "items-center text-center", hero.textAlign === "right" && "items-end text-right")}
        style={{ color: hero.textColor }}
      >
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
        {hero.dateBadgeVisible ? (
          <button
            type="button"
            data-testid="hero-offer-date"
            className="w-fit rounded-full px-4 py-2 text-sm font-black text-slate-950 shadow-sm"
            style={{ background: hero.dateBadgeColor }}
            onClick={(event) => {
              event.stopPropagation()
              selectElement({ type: "text", elementId: "hero.offerDate" })
            }}
          >
            {offerDate}
          </button>
        ) : null}
      </div>
      <SelectionOutline label="Hero" active={selectedElement.type === "hero"} hovered={hovered} />
      {selectedElement.type === "text" && selectedElement.elementId.startsWith("hero") ? <SelectionOutline label="Text" active className="inset-6" /> : null}
    </section>
  )
}
