"use client"

import { forwardRef, useMemo } from "react"

import { getTemplateDefinition, templateRegistry } from "@/components/flyer-templates"
import { TemplateDriven } from "@/components/flyer-templates/TemplateDriven"
import { DEFAULT_LOGO_URL, useStoreProfile } from "@/lib/store-profile"
import type { Flyer } from "@/lib/types"

interface CanvasProps {
  flyer: Flyer
  onTextEdit: (regionId: string, value: string) => void
  onProductCardAction: (productId: string, action: "edit" | "swap" | "colors" | "remove") => void
}

export const Canvas = forwardRef<HTMLDivElement, CanvasProps>(function Canvas(
  { flyer, onTextEdit, onProductCardAction },
  ref
) {
  const profile = useStoreProfile()
  const template = getTemplateDefinition(flyer.template_slug)
  const TemplateComponent = templateRegistry[template.slug]?.Component ?? TemplateDriven
  const store = useMemo(
    () => ({
      name: profile.name,
      tagline: profile.tagline,
      logo_url: profile.logo_url || DEFAULT_LOGO_URL,
      logo_alignment: "left" as const,
      logo_size: "medium" as const,
      show_logo: true,
      address: profile.address,
      city: profile.city,
      pincode: profile.pincode,
      whatsapp_number: profile.whatsapp_number,
      phone: profile.phone,
      email: profile.email,
      price_code: profile.price_code,
      disclaimer: profile.disclaimer,
    }),
    [profile]
  )

  const scale = useMemo(() => {
    if (flyer.paper_size === "A3") return 0.43
    if (flyer.paper_size === "A5") return 0.78
    return 0.55
  }, [flyer.paper_size])

  const scaledHeight = flyer.paper_size === "A3" ? 720 : flyer.paper_size === "A5" ? 620 : 640

  return (
    <div ref={ref} className="flex min-w-[360px] justify-center">
      <div
        className="transition-transform"
        style={{
          transform: `scale(${scale})`,
          transformOrigin: "top center",
          height: scaledHeight,
        }}
      >
        <TemplateComponent
          store={store}
          productStates={flyer.product_states}
          flyer={flyer}
          currency={profile.currency}
          onTextEdit={onTextEdit}
          onProductCardAction={onProductCardAction}
        />
      </div>
    </div>
  )
})
