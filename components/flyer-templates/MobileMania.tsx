"use client"

import { TemplateFrame } from "./_shared/TemplateFrame"
import type { FlyerTemplateProps } from "./_shared/types"

export function MobileMania(props: FlyerTemplateProps) {
  return (
    <TemplateFrame
      {...props}
      headline="Mobile Mania"
      subhead="Counter electronics and recharge-friendly add-on offers."
      hook="LIMITED COUNTER DEALS"
      slots={6}
      gridClass="grid-cols-3 grid-rows-2"
      headerClassName="bg-[linear-gradient(135deg,#020617,#1d4ed8_48%,#fb923c)]"
      bodyClassName="bg-[#eff6ff]"
      accentShape="neon"
    />
  )
}
