"use client"

import { useMemo, useState } from "react"

import { SafeProductImage } from "@/components/common/SafeProductImage"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { formatInr } from "@/lib/discount"
import { searchImageBankItems } from "@/lib/image-bank-search"
import { deriveSupabaseImageBankThumbnailUrl } from "@/lib/image-bank-thumbnails"
import type { Product } from "@/lib/types"

interface ProductSelectorModalProps {
  open: boolean
  slotIndex: number | null
  products: Product[]
  activeProductIds: string[]
  onOpenChange: (open: boolean) => void
  onSelect: (product: Product, slotIndex: number) => void
}

export function ProductSelectorModal({
  open,
  slotIndex,
  products,
  activeProductIds,
  onOpenChange,
  onSelect,
}: ProductSelectorModalProps) {
  const [query, setQuery] = useState("")
  const activeIds = useMemo(() => new Set(activeProductIds), [activeProductIds])
  const filteredProducts = useMemo(() => {
    if (!query.trim()) return products
    const searchable = products.map((product) => ({
      id: product.id,
      canonical_name: product.sku ?? product.name,
      display_name: product.name,
      brand: null,
      category: product.category ?? null,
      image_url: product.image_url ?? "",
      aliases: [product.sku, product.category].filter((value): value is string => Boolean(value)),
      source: "system" as const,
    }))
    const orderedIds = searchImageBankItems(searchable, { query, brandPriority: "branded-first" }).map((item) => item.id)
    const byId = new Map(products.map((product) => [product.id, product]))
    return orderedIds.map((id) => byId.get(id)).filter((product): product is Product => Boolean(product))
  }, [products, query])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid="product-selector-modal" className="max-h-[86vh] w-[94vw] max-w-3xl grid-rows-[auto_auto_minmax(0,1fr)] overflow-hidden p-0 sm:max-w-3xl">
        <DialogHeader className="border-b p-4">
          <DialogTitle>Select Product</DialogTitle>
        </DialogHeader>
        <div className="border-b p-4">
          <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search inventory products" />
        </div>
        <div className="grid min-h-0 gap-2 overflow-y-auto p-4 sm:grid-cols-2">
          {filteredProducts.map((product) => {
            const alreadyActive = activeIds.has(product.id)
            return (
              <div key={product.id} className="grid grid-cols-[56px_minmax(0,1fr)_auto] items-center gap-3 rounded-[8px] border bg-white p-2">
                <div className="size-14 overflow-hidden rounded-md bg-slate-50">
                  <SafeProductImage
                    src={deriveSupabaseImageBankThumbnailUrl(product.image_url) ?? product.image_url ?? null}
                    alt={product.name}
                    fallbackName={product.name}
                    className="h-full w-full object-contain p-1"
                  />
                </div>
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold">{product.name}</div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span>{formatInr(product.sale_price)}</span>
                    {product.regular_price ? <span className="line-through">{formatInr(product.regular_price)}</span> : null}
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  disabled={alreadyActive || slotIndex === null}
                  onClick={() => {
                    if (slotIndex === null) return
                    onSelect(product, slotIndex)
                  }}
                >
                  {alreadyActive ? "In flyer" : "Add"}
                </Button>
              </div>
            )
          })}
          {filteredProducts.length === 0 ? (
            <div className="col-span-full rounded-[8px] border border-dashed p-6 text-center text-sm text-muted-foreground">
              No products found
            </div>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  )
}
