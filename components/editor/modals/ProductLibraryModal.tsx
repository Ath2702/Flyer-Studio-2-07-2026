"use client"

import dynamic from "next/dynamic"

import type { ProductPick } from "@/lib/image-bank-api"
import { sampleProducts } from "@/lib/sample-data"
import { useEditorStore } from "@/lib/editor-store"
import { insertProductIntoSlot } from "@/lib/product-controls"
import type { Product } from "@/lib/types"

const ProductLookupDialog = dynamic(() => import("@/components/product-lookup/ProductLookupDialog").then((mod) => mod.ProductLookupDialog), { ssr: false })

interface ProductLibraryModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  slotIndex?: number | null
}

function productFromPick(pick: ProductPick): Product {
  return {
    id: `bank-${pick.id}`,
    name: pick.display_name,
    image_url: pick.image_url,
    sale_price: pick.price ?? 0,
    regular_price: pick.mrp ?? null,
    image_bank_id: pick.id,
    image_source: "bank",
  }
}

export function ProductLibraryModal({ open, onOpenChange, slotIndex = null }: ProductLibraryModalProps) {
  const setProducts = useEditorStore((state) => state.setProducts)
  const setProductStates = useEditorStore((state) => state.setProductStates)
  const products = useEditorStore((state) => (state.products.length ? state.products : sampleProducts))
  const productStates = useEditorStore((state) => state.productStates)
  const productGrid = useEditorStore((state) => state.zones?.productGrid)
  const updateZones = useEditorStore((state) => state.updateZones)

  function addProduct(product: Product) {
    const productId = product.id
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

  return <ProductLookupDialog open={open} onOpenChange={onOpenChange} onPick={(pick) => addProduct(productFromPick(pick))} />
}
