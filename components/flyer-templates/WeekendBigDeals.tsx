"use client"

import { TemplateFrame } from "./_shared/TemplateFrame"
import type { FlyerTemplateProps } from "./_shared/types"

export function WeekendBigDeals(props: FlyerTemplateProps) {
  return (
    <TemplateFrame
      {...props}
      headline="Weekend Big Deals"
      subhead="Fresh supermarket savings for your family basket."
      hook="SAVE UP TO 35%"
      slots={6}
      gridClass="grid-cols-3 grid-rows-2"
      headerClassName="bg-[linear-gradient(135deg,#050505,#ff3038_62%,#f7c948)]"
      bodyClassName="bg-[#fff7ed]"
      accentShape="combo"
    />
  )
}
