"use client"

import { useState } from "react"
import { MapPin, MessageCircle, Phone, QrCode } from "lucide-react"

import { LogoBadge, resolveLogoUrl } from "@/components/editor/canvas/LogoBadge"
import { SelectionOutline } from "@/components/editor/canvas/SelectionOutline"
import { useStoreProfile } from "@/lib/store-profile"
import { useEditorStore } from "@/lib/editor-store"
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

export function FooterZone() {
  const [hovered, setHovered] = useState(false)
  const profile = useStoreProfile()
  const footer = useEditorStore((state) => state.zones?.footer)
  const copyOverrides = useEditorStore((state) => state.zones?.copyOverrides)
  const templateSlug = useEditorStore((state) => state.zones?.templateSlug)
  const storeOverrides = useEditorStore((state) => state.zones?.store_overrides)
  const selectedElement = useEditorStore((state) => state.selectedElement)
  const selectElement = useEditorStore((state) => state.selectElement)
  const lang = useLang()
  const template = templateSlug ? getTemplateBySlug(templateSlug) : null

  if (!footer) return null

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
      className="relative flex h-full min-h-0 flex-col justify-center px-6 py-3 transition-all duration-700 ease-in-out"
      style={{ background: footer.backgroundColor, color: footer.textColor }}
      onClick={(event) => {
        event.stopPropagation()
        selectElement({ type: "footer" })
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-5">
        <div className="flex min-w-0 items-center gap-4">
          {footer.logoVisible ? <LogoBadge logo_url={logoUrl} alt="Store logo" size="medium" variant="footer" show_placeholder testId="footer-logo-badge" /> : null}
          <div className="grid min-w-0 gap-1">
            <div className="truncate text-lg font-black leading-tight" style={{ color: footer.accentColor ?? footer.textColor }}>{storeName}</div>
            {tagline ? <div className="text-sm font-semibold opacity-85">{tagline}</div> : null}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold opacity-90">
              {address ? <span className="inline-flex items-center gap-1"><MapPin className="size-3" /> {address}</span> : null}
            </div>
          </div>
        </div>
        <div className="grid justify-items-end gap-2 text-right">
            <div className="text-base font-black leading-tight" style={{ color: footer.accentColor ?? footer.textColor }}>{contactLabel}</div>
          <div className="grid gap-1 text-xs font-semibold opacity-95">
            {phone ? <span className="inline-flex items-center justify-end gap-1"><Phone className="size-3" /> {phone}</span> : null}
            {whatsappNumber ? <span className="inline-flex items-center justify-end gap-1"><MessageCircle className="size-3" /> {whatsappNumber}</span> : null}
          </div>
          {footer.qrVisible ? (
            <div className="grid size-16 place-items-center rounded-lg bg-white text-slate-900 shadow-sm">
              <QrCode className="size-9" />
            </div>
          ) : null}
        </div>
      </div>
      
      {termsText ? (
        <div className="mt-3 w-full border-t border-current/20 pt-2 text-center text-[9px] font-medium tracking-wide opacity-75">
          * {termsText}
        </div>
      ) : null}

      <SelectionOutline label="Footer" active={selectedElement.type === "footer"} hovered={hovered} />
    </footer>
  )
}
