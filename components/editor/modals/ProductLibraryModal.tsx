"use client"

import { SafeProductImage } from "@/components/common/SafeProductImage"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { resolveProductImage } from "@/lib/resolve-product-image"
import { sampleProducts } from "@/lib/sample-data"
import { useEditorStore } from "@/lib/editor-store"
import { insertProductIntoSlot } from "@/lib/product-controls"

interface ProductLibraryModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  slotIndex?: number | null
}

export function ProductLibraryModal({ open, onOpenChange, slotIndex = null }: ProductLibraryModalProps) {
  const setProducts = useEditorStore((state) => state.setProducts)
  const setProductStates = useEditorStore((state) => state.setProductStates)
  const products = useEditorStore((state) => (state.products.length ? state.products : sampleProducts))
  const productStates = useEditorStore((state) => state.productStates)
  const productGrid = useEditorStore((state) => state.zones?.productGrid)
  const updateZones = useEditorStore((state) => state.updateZones)

  function addProduct(productId: string) {
    const product = products.find((item) => item.id === productId) ?? sampleProducts.find((item) => item.id === productId)
    if (product && !products.some((item) => item.id === product.id)) {
      setProducts([...products, product])
    }

    if (typeof slotIndex === "number" && slotIndex >= 0) {
      const result = insertProductIntoSlot({
        productIds: productGrid?.productIds ?? [],
        productStates,
        productId,
        slotIndex,
      })
      setProductStates(result.productStates)
      updateZones((zones) => ({
        ...zones,
        productGrid: {
          ...zones.productGrid,
          productCount: Math.max(zones.productGrid.productCount, result.productIds.length),
          productIds: result.productIds,
        },
      }))
    } else {
      const result = insertProductIntoSlot({
        productIds: productGrid?.productIds ?? [],
        productStates,
        productId,
        slotIndex: productGrid?.productIds.length ?? productStates.length,
      })
      setProductStates(result.productStates)
      updateZones((zones) => ({
        ...zones,
        productGrid: {
          ...zones.productGrid,
          productCount: Math.max(zones.productGrid.productCount + 1, result.productIds.length),
          productIds: result.productIds,
        },
      }))
    }
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Product Library</DialogTitle>
          <DialogDescription>Pick an item to place it into the flyer grid.</DialogDescription>
        </DialogHeader>
        <div className="grid max-h-[60vh] gap-2 overflow-y-auto sm:grid-cols-2">
          {products.map((product) => (
            <button
              key={product.id}
              type="button"
              className="grid grid-cols-[56px_minmax(0,1fr)_auto] items-center gap-3 rounded-lg border p-2 text-left hover:bg-muted"
              onClick={() => addProduct(product.id)}
            >
              <SafeProductImage src={resolveProductImage(product)} alt={product.name} fallbackName={product.name} className="size-14 rounded-md" />
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">{product.name}</span>
                <span className="text-xs text-muted-foreground">Rs {product.sale_price}</span>
              </span>
              <span className="inline-flex h-8 items-center justify-center rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground">
                Add
              </span>
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
