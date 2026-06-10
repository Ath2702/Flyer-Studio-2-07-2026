"use client"

import { ChangeEvent, memo, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { Copy, EyeOff, MoveLeft, MoveRight, Plus, RotateCcw, Trash2, Upload } from "lucide-react"
import { toast } from "sonner"

import { SafeProductImage } from "@/components/common/SafeProductImage"
import { SegmentedToggle } from "@/components/editor/controls/SegmentedToggle"
import { Toggle } from "@/components/editor/controls/Toggle"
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
import { normalizePricingSettings } from "@/lib/discount"
import type { OfferBadgeType, Product, ProductState } from "@/lib/types"
import { cn } from "@/lib/utils"

const ProductThumb = memo(function ProductThumb({ product }: { product: Product }) {
  return (
    <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-white">
      <SafeProductImage src={product.image_url} alt={product.name} fallbackName={product.name} className="p-1.5" />
    </div>
  )
})

function ProductField({
  label,
  help,
  prefix,
  children,
}: {
  label: string
  help?: string
  prefix?: string
  children: ReactNode
}) {
  return (
    <label className="grid gap-1 text-xs font-semibold text-zinc-700">
      <span className="flex items-center gap-1">
        {label}
        {help ? <span title={help} className="inline-flex size-4 items-center justify-center rounded-full bg-[#2D3340] text-[10px] font-black text-white">?</span> : null}
      </span>
      <span className={cn("grid items-center rounded-lg border bg-background focus-within:border-[#ED1648] focus-within:ring-2 focus-within:ring-[#ED1648]/20", prefix ? "grid-cols-[24px_minmax(0,1fr)]" : "grid-cols-1")}>
        {prefix ? <span className="pl-2 text-sm font-black text-muted-foreground">{prefix}</span> : null}
        {children}
      </span>
      {/* help text hidden — shown via tooltip on the ? icon only */}
    </label>
  )
}

function fieldInputClass(extra = "") {
  return cn("h-8 border-0 bg-transparent px-2 shadow-none focus-visible:ring-0", extra)
}

export function ProductsEditor() {
  const [query, setQuery] = useState("")
  const [libraryOpen, setLibraryOpen] = useState(false)
  const zones = useEditorStore((state) => state.zones)
  const productGrid = useEditorStore((state) => state.zones?.productGrid)
  const selectedElement = useEditorStore((state) => state.selectedElement)
  const products = useEditorStore((state) => (state.products.length ? state.products : sampleProducts))
  const productStates = useEditorStore((state) => state.productStates)
  const setProducts = useEditorStore((state) => state.setProducts)
  const setProductStates = useEditorStore((state) => state.setProductStates)
  const updateProduct = useEditorStore((state) => state.updateProduct)
  const updateProductState = useEditorStore((state) => state.updateProductState)
  const updateZones = useEditorStore((state) => state.updateZones)
  const selectedRef = useRef<HTMLDivElement | null>(null)
  const productById = useMemo(() => {
    const map = new Map<string, Product>()
    sampleProducts.forEach((product) => map.set(product.id, product))
    products.forEach((product) => map.set(product.id, product))
    return map
  }, [products])
  const globalPricing = useMemo(
    () => normalizePricingSettings(zones?.pricing_settings, zones?.productGrid),
    [zones?.pricing_settings, zones?.productGrid]
  )
  const stateByProductId = useMemo(() => new Map(productStates.map((state) => [state.productId, state])), [productStates])

  const orderedProducts = useMemo(() => {
    const ids = productGrid?.productIds.length ? productGrid.productIds : sampleProducts.slice(0, productGrid?.productCount ?? 6).map((product) => product.id)
    return ids
      .flatMap((id) => {
        const baseProduct = productById.get(id)
        if (!baseProduct) return []
        const state = stateByProductId.get(id)
        return [{
          state,
          product: mergeProductWithState(baseProduct, state),
        }]
      })
  }, [productById, productGrid?.productCount, productGrid?.productIds, stateByProductId])

  const filteredProducts = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()
    return orderedProducts.filter(({ product }) => product.name.toLowerCase().includes(normalizedQuery))
  }, [orderedProducts, query])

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
                  <ProductField label="Product name">
                    <Input
                      value={product.name}
                      placeholder="e.g. Fresh Tomato"
                      onChange={(event) => updateProduct(product.id, { name: event.target.value })}
                      aria-label="Product name"
                      className={fieldInputClass()}
                    />
                  </ProductField>
                  <div className="grid grid-cols-3 gap-2">
                    <ProductField label="Sale price" prefix={"\u20b9"} help="Price customers will pay">
                      <Input
                        type="number"
                        value={product.sale_price}
                        placeholder="45"
                        onChange={(event) => updateProduct(product.id, { sale_price: Number(event.target.value) })}
                        aria-label="Sale price"
                        className={fieldInputClass("pl-0")}
                      />
                    </ProductField>
                    <ProductField label="MRP" prefix={"\u20b9"} help="Original printed price / regular price">
                      <Input
                        type="number"
                        value={product.regular_price ?? ""}
                        placeholder="60"
                        onChange={(event) => updateProduct(product.id, { regular_price: Number(event.target.value) || null })}
                        aria-label="MRP"
                        className={fieldInputClass("pl-0")}
                      />
                    </ProductField>
                    <ProductField label="Unit" help="Quantity shown under price">
                      <Input
                        value={product.unit ?? ""}
                        placeholder="1 kg, 500 g, 1 L, pack"
                        onChange={(event) => updateProduct(product.id, { unit: event.target.value })}
                        aria-label="Unit"
                        className={fieldInputClass()}
                      />
                    </ProductField>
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
                <Button type="button" size="sm" variant="destructive" onClick={() => remove(product.id)}>
                  <Trash2 /> Remove
                </Button>
              </div>
            </Card>
          )
        })}
      </div>
      <section className="grid gap-3 rounded-xl border bg-card p-4">
        <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Price Tag Settings
        </div>
        <p className="text-xs text-muted-foreground -mt-1">
          Applies to all products on the flyer
        </p>

        <Toggle
          label="Show price"
          checked={Boolean(globalPricing.show_price)}
          onChange={(show_price) =>
            updateZones((z) => ({ ...z, pricing_settings: { ...z.pricing_settings!, show_price } }))
          }
        />
        <Toggle
          label="Show MRP"
          checked={Boolean(globalPricing.show_mrp)}
          onChange={(show_mrp) =>
            updateZones((z) => ({ ...z, pricing_settings: { ...z.pricing_settings!, show_mrp } }))
          }
        />
        <Toggle
          label="Show offer badge"
          checked={Boolean(globalPricing.show_offer_badge)}
          onChange={(show_offer_badge) =>
            updateZones((z) => ({ ...z, pricing_settings: { ...z.pricing_settings!, show_offer_badge } }))
          }
        />

        <SegmentedToggle<OfferBadgeType>
          label="Badge type"
          value={globalPricing.offer_badge_type ?? "save"}
          options={[
            { label: "SAVE", value: "save" },
            { label: "% OFF", value: "percentage" },
            { label: "Custom", value: "custom" },
            { label: "None", value: "none" },
          ]}
          testIdPrefix="global-badge-type"
          onChange={(offer_badge_type) =>
            updateZones((z) => ({
              ...z,
              pricing_settings: {
                ...z.pricing_settings!,
                offer_badge_type,
                show_offer_badge: offer_badge_type !== "none",
              },
            }))
          }
        />
      </section>
      <Button type="button" onClick={() => setLibraryOpen(true)}>
        <Plus /> Add Product
      </Button>
      <ProductLibraryModal open={libraryOpen} onOpenChange={setLibraryOpen} />
    </div>
  )
}
