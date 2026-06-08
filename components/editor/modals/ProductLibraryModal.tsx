"use client"

import { SafeProductImage } from "@/components/common/SafeProductImage"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { resolveProductImage } from "@/lib/resolve-product-image"
import { sampleProducts } from "@/lib/sample-data"
import { useEditorStore } from "@/lib/editor-store"

interface ProductLibraryModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function ProductLibraryModal({ open, onOpenChange }: ProductLibraryModalProps) {
  const setProducts = useEditorStore((state) => state.setProducts)
  const products = useEditorStore((state) => (state.products.length ? state.products : sampleProducts))
  const updateZones = useEditorStore((state) => state.updateZones)

  function addProduct(productId: string) {
    const product = products.find((item) => item.id === productId) ?? sampleProducts.find((item) => item.id === productId)
    if (product && !products.some((item) => item.id === product.id)) {
      setProducts([...products, product])
    }

    updateZones((zones) => ({
      ...zones,
      productGrid: {
        ...zones.productGrid,
        productCount: zones.productGrid.productCount + 1,
        productIds: [...zones.productGrid.productIds, productId],
      },
    }))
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
              <Button size="sm" type="button">
                Add
              </Button>
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
