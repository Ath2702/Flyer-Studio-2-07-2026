"use client"

import { TemplateFrame } from "./_shared/TemplateFrame"
import type { FlyerTemplateProps } from "./_shared/types"

export function BeyondTheBasics(props: FlyerTemplateProps) {
  return (
    <TemplateFrame
      {...props}
      headline="Beyond the Basics"
      subhead="Discover premium picks beyond the usual grocery basket."
      hook="TRENDING PICKS"
      slots={6}
      gridClass="grid-cols-3 grid-rows-2"
      headerClassName="bg-[linear-gradient(135deg,#0c4a6e,#38bdf8_65%,#e0f2fe)]"
      bodyClassName="bg-[#f0f9ff]"
      accentShape="sky"
    />
  )
}
