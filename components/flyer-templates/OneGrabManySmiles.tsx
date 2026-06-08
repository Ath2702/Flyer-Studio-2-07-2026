"use client"

import { TemplateFrame } from "./_shared/TemplateFrame"
import type { FlyerTemplateProps } from "./_shared/types"

export function OneGrabManySmiles(props: FlyerTemplateProps) {
  return (
    <TemplateFrame
      {...props}
      headline="One Grab Many Smiles"
      subhead="Snack aisle favorites with cheerful shelf-ready energy."
      hook="SNACKS THAT SELL"
      slots={10}
      gridClass="grid-cols-5 grid-rows-2"
      headerClassName="bg-[linear-gradient(135deg,#713f12,#facc15_55%,#ff3038)]"
      bodyClassName="bg-[#fefce8]"
      accentShape="burst"
    />
  )
}
