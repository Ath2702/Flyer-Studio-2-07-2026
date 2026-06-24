"use client"

import type { CSSProperties } from "react"
import { useMemo, useState } from "react"
import { MapPin, MessageCircle, Phone, QrCode } from "lucide-react"

import { LogoBadge, resolveLogoUrl } from "@/components/editor/canvas/LogoBadge"
import { SelectionOutline } from "@/components/editor/canvas/SelectionOutline"
import { useStoreProfile } from "@/lib/store-profile"
import { useEditorStore } from "@/lib/editor-store"
import { resolveFlyerSurfacePalette, type FlyerSurfacePalette } from "@/lib/flyer/palette-resolver"
import { cleanStoreProfileText, hasStoreContact, isPlaceholderStoreName } from "@/lib/is-store-profile-complete"
import { pickLang, resolveCopy, useLang } from "@/lib/i18n"
import { MARATHI_CTA } from "@/lib/marathi-copy-bank"
import { getTemplateBySlug } from "@/lib/sample-templates"

function clean(value?: string | null) {
  return value?.trim() || null
}

function cleanContact(value?: string | null) {
  return hasStoreContact(value) ? cleanStoreProfileText(value) : null
}

function cleanStoreName(value?: string | null) {
  const normalized = clean(value)
  if (!normalized || isPlaceholderStoreName(normalized)) return null
  return normalized
}

type FooterZoneProps = {
  surfacePalette?: FlyerSurfacePalette
}

export function FooterZone({ surfacePalette }: FooterZoneProps = {}) {
  const [hovered, setHovered] = useState(false)
  const profile = useStoreProfile()
  const zones = useEditorStore((state) => state.zones)
  const footer = useEditorStore((state) => state.zones?.footer)
  const copyOverrides = useEditorStore((state) => state.zones?.copyOverrides)
  const templateSlug = useEditorStore((state) => state.zones?.templateSlug)
  const storeOverrides = useEditorStore((state) => state.zones?.store_overrides)
  const selectedElement = useEditorStore((state) => state.selectedElement)
  const selectElement = useEditorStore((state) => state.selectElement)
  const lang = useLang()
  const template = templateSlug ? getTemplateBySlug(templateSlug) : null
  const resolvedSurfacePalette = useMemo(() => surfacePalette ?? (zones ? resolveFlyerSurfacePalette(zones) : null), [surfacePalette, zones])

  if (!footer) return null

  const footerBackground = resolvedSurfacePalette?.footerBackground ?? footer.backgroundColor
  const footerText = resolvedSurfacePalette?.footerText ?? footer.textColor
  const footerAccent = resolvedSurfacePalette?.footerAccent ?? footer.accentColor ?? footerText
  const footerSurfaceStyle = {
    "--flyer-footer-bg": footerBackground,
    "--flyer-footer-text": footerText,
    "--flyer-footer-accent": footerAccent,
    "--flyer-accent": footerAccent,
    background: footerBackground,
    color: footerText,
  } as CSSProperties

  const overrideStoreName = pickLang(storeOverrides?.store_name ?? undefined, storeOverrides?.store_name_mr ?? undefined, lang)
  const profileStoreName = pickLang(profile.name, profile.name_mr, lang) ?? profile.name
  const storeName = cleanStoreName(overrideStoreName) ?? cleanStoreName(profileStoreName) ?? "Set up store"
  const overrideAddress = pickLang(storeOverrides?.address ?? undefined, storeOverrides?.address_mr ?? undefined, lang)
  const profileAddress = pickLang(profile.address, profile.address_mr, lang)
  const address = clean(overrideAddress) ?? clean(profileAddress) ?? "Add address in Store settings"
  const tagline = pickLang(profile.tagline, profile.tagline_mr, lang)
  const phone = cleanContact(storeOverrides?.phone) ?? cleanContact(profile.phone)
  const whatsappNumber = cleanContact(storeOverrides?.whatsapp_number) ?? cleanContact(profile.whatsapp_number)
  const contactOverride = copyOverrides?.[`${lang}:footer.contactLabel`]
  const contactDefault = lang === "mr" ? template?.defaultCopy.mr?.["footer.contactLabel"] : template?.defaultCopy.en["footer.contactLabel"]
  const contactLabel = contactOverride ?? contactDefault ?? (lang === "mr" ? MARATHI_CTA["footer.contactLabel"] : "Contact Us")
  const termsText = resolveCopy(template, copyOverrides, lang, "footer.termsText") || footer.customTermsText
  const logoUrl = resolveLogoUrl({
    overrideLogoUrl: storeOverrides?.logo_url,
    profileLogoUrl: profile.logo_url,
  })

  return (
    <footer
      data-testid="zone-footer"
      className="relative grid h-full min-h-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-5 px-6 py-3"
      style={footerSurfaceStyle}
      onClick={(event) => {
        event.stopPropagation()
        selectElement({ type: "footer" })
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div className="flex min-w-0 items-center gap-4">
        {footer.logoVisible ? <LogoBadge logo_url={logoUrl} alt="Store logo" size="medium" variant="footer" show_placeholder testId="footer-logo-badge" /> : null}
        <div className="grid min-w-0 gap-1">
          <div className="truncate text-lg font-black leading-tight" style={{ color: footerAccent }}>{storeName}</div>
          {tagline ? <div className="text-sm font-semibold opacity-85">{tagline}</div> : null}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold opacity-90">
            {address ? <span className="inline-flex items-center gap-1"><MapPin className="size-3" /> {address}</span> : null}
          </div>
          {termsText ? <div className="text-[10px] opacity-70">{termsText}</div> : null}
        </div>
      </div>
      <div className="grid justify-items-end gap-2 text-right">
          <div className="text-base font-black leading-tight" style={{ color: footerAccent }}>{contactLabel}</div>
        <div className="grid gap-1 text-xs font-semibold opacity-95">
          {phone ? <span className="inline-flex items-center justify-end gap-1"><Phone className="size-3" /> {phone}</span> : null}
          {whatsappNumber ? <span className="inline-flex items-center justify-end gap-1"><MessageCircle className="size-3" /> {whatsappNumber}</span> : null}
        </div>
        {footer.qrVisible ? (
          <div className="grid size-16 place-items-center rounded-lg bg-white text-slate-900">
            <QrCode className="size-9" />
          </div>
        ) : null}
      </div>
      <SelectionOutline label="Footer" active={selectedElement.type === "footer"} hovered={hovered} />
    </footer>
  )
}
