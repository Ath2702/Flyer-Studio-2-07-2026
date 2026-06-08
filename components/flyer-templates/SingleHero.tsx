"use client"

import { TemplateFrame } from "./_shared/TemplateFrame"
import type { FlyerTemplateProps } from "./_shared/types"

export function SingleHero(props: FlyerTemplateProps) {
  return (
    <TemplateFrame
      {...props}
      headline="Single Hero Deal"
      subhead="One unbeatable headline offer for maximum shop-floor impact."
      hook="DEAL OF THE WEEK"
      slots={1}
      gridClass="grid-cols-1 grid-rows-1"
      headerClassName="bg-[linear-gradient(135deg,#111827,#ff3038)]"
      bodyClassName="bg-[#f8fafc] p-12"
      accentShape="combo"
    />
  )
}
