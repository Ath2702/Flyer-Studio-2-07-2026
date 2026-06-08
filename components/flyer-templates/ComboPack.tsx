"use client"

import { TemplateFrame } from "./_shared/TemplateFrame"
import type { FlyerTemplateProps } from "./_shared/types"

export function ComboPack(props: FlyerTemplateProps) {
  return (
    <TemplateFrame
      {...props}
      headline="Combo Pack"
      subhead="Bundle favorites together and move more baskets quickly."
      hook="BUY TOGETHER SAVE MORE"
      slots={3}
      gridClass="grid-cols-3 grid-rows-1"
      headerClassName="bg-[linear-gradient(135deg,#050505,#7c2d12_50%,#f97316)]"
      bodyClassName="bg-[#fff7ed] p-10"
      accentShape="combo"
    />
  )
}
