"use client"

import { TemplateFrame } from "./_shared/TemplateFrame"
import type { FlyerTemplateProps } from "./_shared/types"

export function DoubleTheDelight(props: FlyerTemplateProps) {
  return (
    <TemplateFrame
      {...props}
      headline="Double The Delight"
      subhead="Paired offers that make half-price hooks easy to see."
      hook="HALF THE PRICE"
      slots={4}
      gridClass="grid-cols-2 grid-rows-2"
      headerClassName="bg-[linear-gradient(135deg,#050505,#be123c_52%,#facc15)]"
      bodyClassName="bg-[#fff1f2]"
      accentShape="combo"
    />
  )
}
