"use client"

import { ProductCard } from "@/components/flyer-templates/_shared/ProductCard"
import type { ProductState } from "@/lib/types"

interface LivePreviewProps {
  state: ProductState
}

export function LivePreview({ state }: LivePreviewProps) {
  return (
    <div>
      <div className="mb-3 text-sm font-semibold">Live Preview</div>
      <div className="h-[360px] rounded-[8px] border border-dashed p-3">
        <ProductCard
          state={state}
          currency="INR"
          priceTextColor="#ffffff"
          mrpTextColor="#111111"
          priceHue={0}
          mrpHue={0}
          globalPriceSize={0}
          nameFontSize={0}
        />
      </div>
      <p className="mt-2 text-xs text-muted-foreground">Updates in real-time</p>
    </div>
  )
}
