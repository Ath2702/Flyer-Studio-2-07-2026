"use client"

import { getTemplateBySlug } from "@/lib/sample-templates"
import { TemplateFrame } from "./_shared/TemplateFrame"
import type { FlyerTemplateProps } from "./_shared/types"

function gridForSlots(slots: number) {
  if (slots <= 1) return "grid-cols-1 grid-rows-1"
  if (slots <= 3) return "grid-cols-3 grid-rows-1"
  if (slots <= 4) return "grid-cols-2 grid-rows-2"
  if (slots <= 6) return "grid-cols-3 grid-rows-2"
  if (slots <= 8) return "grid-cols-4 grid-rows-2"
  if (slots <= 10) return "grid-cols-5 grid-rows-2"
  if (slots <= 12) return "grid-cols-4 grid-rows-3"
  return "grid-cols-5 grid-rows-3"
}

export function TemplateDriven(props: FlyerTemplateProps) {
  const template = getTemplateBySlug(props.flyer.template_slug)
  const slots = template?.product_slots ?? props.productStates.length

  return (
    <TemplateFrame
      {...props}
      headline={template?.title ?? template?.name ?? props.flyer.title}
      subhead={template?.subtitle ?? template?.description ?? "Fresh supermarket savings for every basket."}
      hook={template?.badges.includes("hot") ? "HOT DEALS" : template?.badges.includes("new") ? "NEW OFFERS" : "SAVE MORE"}
      slots={slots}
      gridClass={gridForSlots(slots)}
      headerClassName=""
      bodyClassName="bg-[#f8fafc]"
      accentShape="clean"
    />
  )
}
