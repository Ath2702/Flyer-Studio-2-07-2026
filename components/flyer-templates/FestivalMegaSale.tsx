"use client"

import { TemplateFrame } from "./_shared/TemplateFrame"
import type { FlyerTemplateProps } from "./_shared/types"

export function FestivalMegaSale(props: FlyerTemplateProps) {
  return (
    <TemplateFrame
      {...props}
      headline="Festival Mega Sale"
      subhead="Celebrate with premium grocery deals and family favorites."
      hook="FESTIVAL SPECIAL"
      slots={4}
      gridClass="grid-cols-2 grid-rows-2"
      headerClassName="bg-[linear-gradient(135deg,#4c0519,#991b1b_55%,#facc15)]"
      bodyClassName="bg-[#fff7ed]"
      accentShape="festival"
    />
  )
}
