"use client"

import { TemplateFrame } from "./_shared/TemplateFrame"
import type { FlyerTemplateProps } from "./_shared/types"

export function RefreshYourCart(props: FlyerTemplateProps) {
  return (
    <TemplateFrame
      {...props}
      headline="Refresh Your Cart"
      subhead="Weekend pantry refresh offers for fast shopping decisions."
      hook="FILL THE CART"
      slots={8}
      gridClass="grid-cols-4 grid-rows-2"
      headerClassName="bg-[linear-gradient(135deg,#431407,#fb923c_58%,#facc15)]"
      bodyClassName="bg-[#fff7ed]"
      accentShape="burst"
    />
  )
}
