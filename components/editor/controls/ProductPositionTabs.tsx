"use client"

import { useState } from "react"

import { PricePositionControl } from "@/components/editor/controls/PricePositionControl"
import { ProductPositionControl } from "@/components/editor/controls/ProductPositionControl"
import type { ProductImagePosition } from "@/lib/product-image-position"
import type { PricingSettings } from "@/lib/types"
import { cn } from "@/lib/utils"

type PriceBlockPosition = NonNullable<PricingSettings["price_block_position"]>

interface ProductPositionTabsProps {
  pricePosition?: Partial<PriceBlockPosition> | null
  productPosition?: Partial<ProductImagePosition> | null
  onPriceChange: (value: PriceBlockPosition) => void
  onProductChange: (value: ProductImagePosition) => void
}

export function ProductPositionTabs({
  pricePosition,
  productPosition,
  onPriceChange,
  onProductChange,
}: ProductPositionTabsProps) {
  const [activeTab, setActiveTab] = useState<"price" | "product">("price")

  return (
    <div className="grid gap-3 rounded-lg border p-3">
      <div className="grid grid-cols-2 gap-1 rounded-md bg-muted p-1" aria-label="Product card position controls">
        <button
          type="button"
          aria-pressed={activeTab === "price"}
          className={cn(
            "rounded px-2 py-1.5 text-xs font-bold transition",
            activeTab === "price" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
          )}
          onClick={() => setActiveTab("price")}
        >
          Price Position
        </button>
        <button
          type="button"
          aria-pressed={activeTab === "product"}
          className={cn(
            "rounded px-2 py-1.5 text-xs font-bold transition",
            activeTab === "product" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
          )}
          onClick={() => setActiveTab("product")}
        >
          Product Position
        </button>
      </div>
      {activeTab === "price" ? (
        <PricePositionControl value={pricePosition} onChange={onPriceChange} />
      ) : (
        <ProductPositionControl value={productPosition} onChange={onProductChange} />
      )}
    </div>
  )
}
