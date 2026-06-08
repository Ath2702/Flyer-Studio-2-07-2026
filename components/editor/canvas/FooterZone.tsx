"use client"

import { useState } from "react"
import Image from "next/image"
import { MapPin, MessageCircle, Phone, QrCode } from "lucide-react"

import { SelectionOutline } from "@/components/editor/canvas/SelectionOutline"
import { DEFAULT_LOGO_URL, useStoreProfile } from "@/lib/store-profile"
import { useEditorStore } from "@/lib/editor-store"
import { pickLang, resolveCopy, useLang } from "@/lib/i18n"
import { MARATHI_CTA } from "@/lib/marathi-copy-bank"
import { getTemplateBySlug } from "@/lib/sample-templates"

export function FooterZone() {
  const [hovered, setHovered] = useState(false)
  const profile = useStoreProfile()
  const zones = useEditorStore((state) => state.zones)
  const selectedElement = useEditorStore((state) => state.selectedElement)
  const selectElement = useEditorStore((state) => state.selectElement)
  const footer = zones?.footer
  const lang = useLang()
  const template = zones?.templateSlug ? getTemplateBySlug(zones.templateSlug) : null

  if (!footer) return null

  const storeName = pickLang(profile.name, profile.name_mr, lang) ?? profile.name
  const address = pickLang(profile.address, profile.address_mr, lang)
  const tagline = pickLang(profile.tagline, profile.tagline_mr, lang)
  const contactOverride = zones?.copyOverrides?.[`${lang}:footer.contactLabel`]
  const contactDefault = lang === "mr" ? template?.defaultCopy.mr?.["footer.contactLabel"] : template?.defaultCopy.en["footer.contactLabel"]
  const contactLabel = contactOverride ?? contactDefault ?? (lang === "mr" ? MARATHI_CTA["footer.contactLabel"] : "Contact Us")
  const termsText = resolveCopy(template, zones?.copyOverrides, lang, "footer.termsText") || footer.customTermsText

  return (
    <footer
      data-testid="zone-footer"
      className="relative grid h-full min-h-0 grid-cols-[1fr_auto] items-center gap-4 px-6 py-3"
      style={{ background: footer.backgroundColor, color: footer.textColor }}
      onClick={(event) => {
        event.stopPropagation()
        selectElement({ type: "footer" })
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div className="flex items-center gap-4">
        {footer.logoVisible ? <Image src={profile.logo_url || DEFAULT_LOGO_URL} alt="Store logo" width={56} height={56} className="size-14 rounded bg-white object-contain p-1" /> : null}
        <div className="grid gap-1">
          <div className="text-lg font-black leading-tight">{storeName}</div>
          {tagline ? <div className="text-sm font-semibold opacity-85">{tagline}</div> : null}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold opacity-90">
            {address ? <span className="inline-flex items-center gap-1"><MapPin className="size-3" /> {address}</span> : null}
          </div>
          {termsText ? <div className="text-[10px] opacity-70">{termsText}</div> : null}
        </div>
      </div>
      <div className="grid justify-items-end gap-2 text-right">
          <div className="text-base font-black leading-tight">{contactLabel}</div>
        <div className="grid gap-1 text-xs font-semibold opacity-95">
          {profile.phone ? <span className="inline-flex items-center justify-end gap-1"><Phone className="size-3" /> {profile.phone}</span> : null}
          {profile.whatsapp_number ? <span className="inline-flex items-center justify-end gap-1"><MessageCircle className="size-3" /> {profile.whatsapp_number}</span> : null}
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
