"use client"

import { TemplateFrame } from "./_shared/TemplateFrame"
import type { FlyerTemplateProps } from "./_shared/types"

export function FishSoFresh(props: FlyerTemplateProps) {
  return (
    <TemplateFrame
      {...props}
      headline="Fish So Fresh"
      subhead="Cool seafood offers styled for fresh counter promotions."
      hook="FRESH CATCH DEALS"
      slots={4}
      gridClass="grid-cols-2 grid-rows-2"
      headerClassName="bg-[linear-gradient(135deg,#082f49,#0e7490_58%,#67e8f9)]"
      bodyClassName="bg-[#ecfeff]"
      accentShape="fish"
    />
  )
}
