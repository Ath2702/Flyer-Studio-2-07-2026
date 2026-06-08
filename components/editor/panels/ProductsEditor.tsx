"use client"

import { ChangeEvent, useEffect, useMemo, useRef, useState } from "react"
import { Copy, EyeOff, MoveLeft, MoveRight, Plus, RotateCcw, Trash2, Upload } from "lucide-react"
import { toast } from "sonner"

import { SafeProductImage } from "@/components/common/SafeProductImage"
import { ProductLibraryModal } from "@/components/editor/modals/ProductLibraryModal"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { saveLocalImage } from "@/lib/image-storage"
import { makeDefaultProductState } from "@/lib/flyer"
import { mergeProductWithState } from "@/lib/resolve-product-image"
import { sampleProducts } from "@/lib/sample-data"
import { useEditorStore } from "@/lib/editor-store"
import type { Product, ProductState } from "@/lib/types"
import { cn } from "@/lib/utils"

function byId(products: Product[], id: string) {
  return products.find((product) => product.id === id) ?? sampleProducts.find((product) => product.id === id)
}

function stateById(productStates: ProductState[], id: string) {
  return productStates.find((state) => state.productId === id)
}

function ProductThumb({ product }: { product: Product }) {
  return (
    <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-white">
      <SafeProductImage src={product.image_url} alt={product.name} fallbackName={product.name} className="p-1.5" />
    </div>
  )
}

export function ProductsEditor() {
  const [query, setQuery] = useState("")
  const [libraryOpen, setLibraryOpen] = useState(false)
  const zones = useEditorStore((state) => state.zones)
  const selectedElement = useEditorStore((state) => state.selectedElement)
  const products = useEditorStore((state) => (state.products.length ? state.products : sampleProducts))
  const productStates = useEditorStore((state) => state.productStates)
  const setProducts = useEditorStore((state) => state.setProducts)
  const setProductStates = useEditorStore((state) => state.setProductStates)
  const updateProduct = useEditorStore((state) => state.updateProduct)
  const updateProductState = useEditorStore((state) => state.updateProductState)
  const updateZones = useEditorStore((state) => state.updateZones)
  const selectedRef = useRef<HTMLDivElement | null>(null)

  const orderedProducts = useMemo(() => {
    const ids = zones?.productGrid.productIds.length ? zones.productGrid.productIds : sampleProducts.slice(0, zones?.productGrid.productCount ?? 6).map((product) => product.id)
    return ids
      .flatMap((id) => {
        const baseProduct = byId(products, id)
        if (!baseProduct) return []
        const state = stateById(productStates, id)
        return [{
          state,
          product: mergeProductWithState(baseProduct, state),
        }]
      })
  }, [products, productStates, zones])

  const filteredProducts = orderedProducts.filter(({ product }) => product.name.toLowerCase().includes(query.trim().toLowerCase()))

  useEffect(() => {
    if (selectedElement.type === "product") {
      selectedRef.current?.scrollIntoView({ block: "center" })
    }
  }, [selectedElement])

  function move(productId: string, direction: -1 | 1) {
    updateZones((oldZones) => {
      const productIds = [...oldZones.productGrid.productIds]
      const index = productIds.indexOf(productId)
      const nextIndex = index + direction
      if (index < 0 || nextIndex < 0 || nextIndex >= productIds.length) return oldZones
      ;[productIds[index], productIds[nextIndex]] = [productIds[nextIndex], productIds[index]]
      return { ...oldZones, productGrid: { ...oldZones.productGrid, productIds } }
    })
  }

  function remove(productId: string) {
    updateZones((oldZones) => {
      const productIds = oldZones.productGrid.productIds.filter((id) => id !== productId)
      return { ...oldZones, productGrid: { ...oldZones.productGrid, productIds, productCount: productIds.length } }
    })
  }

  function duplicate(product: Product, sourceState?: ProductState) {
    const copyId = `${product.id}-copy-${Date.now()}`
    const copy = { ...product, id: copyId, name: `${product.name} Copy` }
    const copyState = {
      ...makeDefaultProductState(copyId, productStates.length),
      override: {
        ...sourceState?.override,
        name: copy.name,
        sale_price: copy.sale_price,
        regular_price: copy.regular_price ?? undefined,
        image_url: copy.image_url ?? undefined,
      },
    }

    setProducts([...products, copy])
    setProductStates([...productStates, copyState])
    updateZones((oldZones) => ({ ...oldZones, productGrid: { ...oldZones.productGrid, productIds: [...oldZones.productGrid.productIds, copy.id], productCount: oldZones.productGrid.productCount + 1 } }))
  }

  async function uploadProductImage(productId: string, event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith("image/")) {
      toast.error("Upload a product image")
      event.target.value = ""
      return
    }

    try {
      const imageUrl = await saveLocalImage(file, "editor-upload")
      updateProductState(productId, (state) => ({
        ...state,
        custom_image_url: imageUrl,
        image_url: imageUrl,
        override: {
          ...state.override,
          custom_image_url: imageUrl,
          image_url: imageUrl,
        },
      }))
      toast.success("Product image updated")
    } finally {
      event.target.value = ""
    }
  }

  function restoreInventoryImage(productId: string) {
    updateProductState(productId, (state) => {
      const override = { ...state.override }
      delete override.custom_image_url
      delete override.image_url
      return { ...state, custom_image_url: null, image_url: null, override }
    })
    toast.success("Using inventory image")
  }

  function hide(productId: string) {
    updateProductState(productId, (state) => ({ ...state, hidden: true }))
  }

  return (
    <div data-editor-panel="products" data-testid="panel-products" className="grid gap-4 p-4">
      <header className="flex items-start justify-between gap-3">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Products</div>
          <h2 className="mt-1 text-lg font-bold">Flyer product list</h2>
        </div>
        <Badge variant="outline">{orderedProducts.length} items</Badge>
      </header>
      <Input placeholder="Search flyer products" value={query} onChange={(event) => setQuery(event.target.value)} />
      <div className="grid gap-3">
        {filteredProducts.map(({ product, state }, index) => {
          const selected = selectedElement.type === "product" && selectedElement.productId === product.id
          const hidden = Boolean(state?.hidden)

          return (
            <Card key={product.id} ref={selected ? selectedRef : undefined} data-testid="panel-product-card" data-product-id={product.id} className={cn("gap-3 rounded-lg p-3", selected && "ring-2 ring-blue-500", hidden && "opacity-60")}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                  <span>#{index + 1}</span>
                  {hidden ? <Badge variant="outline">Hidden</Badge> : null}
                </div>
                <div className="flex gap-1">
                  <Button size="icon-xs" variant="ghost" title="Move left" onClick={() => move(product.id, -1)}>
                    <MoveLeft />
                  </Button>
                  <Button size="icon-xs" variant="ghost" title="Move right" onClick={() => move(product.id, 1)}>
                    <MoveRight />
                  </Button>
                  <Button size="icon-xs" variant="ghost" title="Duplicate" onClick={() => duplicate(product, state)}>
                    <Copy />
                  </Button>
                  <Button size="icon-xs" variant="destructive" title="Remove" onClick={() => remove(product.id)}>
                    <Trash2 />
                  </Button>
                </div>
              </div>
              <div className="grid grid-cols-[56px_minmax(0,1fr)] gap-3">
                <ProductThumb product={product} />
                <div className="grid gap-2">
                  <Input value={product.name} onChange={(event) => updateProduct(product.id, { name: event.target.value })} aria-label="Product name" />
                  <div className="grid grid-cols-3 gap-2">
                    <Input type="number" value={product.sale_price} onChange={(event) => updateProduct(product.id, { sale_price: Number(event.target.value) })} aria-label="Sale price" />
                    <Input type="number" value={product.regular_price ?? ""} onChange={(event) => updateProduct(product.id, { regular_price: Number(event.target.value) || null })} aria-label="MRP" />
                    <Input value={product.unit ?? ""} onChange={(event) => updateProduct(product.id, { unit: event.target.value })} aria-label="Unit" />
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className={cn(buttonVariants({ variant: "outline", size: "sm" }), "cursor-pointer")}>
                  <Upload /> Replace image
                  <input type="file" accept="image/*" className="hidden" onChange={(event) => void uploadProductImage(product.id, event)} />
                </label>
                <Button type="button" size="sm" variant="outline" onClick={() => restoreInventoryImage(product.id)}>
                  <RotateCcw /> Use inventory
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={() => hide(product.id)}>
                  <EyeOff /> Hide
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={() => duplicate(product, state)}>
                  <Copy /> Copy
                </Button>
              </div>
            </Card>
          )
        })}
      </div>
      <Button type="button" onClick={() => setLibraryOpen(true)}>
        <Plus /> Add Product
      </Button>
      <ProductLibraryModal open={libraryOpen} onOpenChange={setLibraryOpen} />
    </div>
  )
}
