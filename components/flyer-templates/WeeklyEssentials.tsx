"use client"

import { TemplateFrame } from "./_shared/TemplateFrame"
import type { FlyerTemplateProps } from "./_shared/types"

export function WeeklyEssentials(props: FlyerTemplateProps) {
  return (
    <TemplateFrame
      {...props}
      headline="Weekly Essentials"
      subhead="Staples, snacks, cleaning and daily grocery prices."
      hook="SMART FAMILY CART"
      slots={12}
      gridClass="grid-cols-4 grid-rows-3"
      headerClassName="bg-[linear-gradient(135deg,#050505,#334155)]"
      bodyClassName="bg-white"
      accentShape="clean"
    />
  )
}
