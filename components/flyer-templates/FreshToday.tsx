"use client"

import { TemplateFrame } from "./_shared/TemplateFrame"
import type { FlyerTemplateProps } from "./_shared/types"

export function FreshToday(props: FlyerTemplateProps) {
  return (
    <TemplateFrame
      {...props}
      headline="Fresh Today"
      subhead="Handpicked produce and chilled dairy offers for today."
      hook="TODAY ONLY"
      slots={8}
      gridClass="grid-cols-4 grid-rows-2"
      headerClassName="bg-[linear-gradient(135deg,#052e16,#16a34a_60%,#bef264)]"
      bodyClassName="bg-[#f0fdf4]"
      accentShape="burst"
    />
  )
}
