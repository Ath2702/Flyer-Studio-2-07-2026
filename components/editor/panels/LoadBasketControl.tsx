"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { ChevronDown, Loader2, Settings2, ShoppingBasket } from "lucide-react"
import { toast } from "sonner"

import { Button, buttonVariants } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"
import { createBasketGridLayout } from "@/lib/basket-grid-layout"
import { getRecentBasket, rememberRecentBasket } from "@/lib/basket-storage"
import { buildQueryCacheKey, cachedQuery } from "@/lib/client/query-cache"
import type { BasketItem, BasketSummary, BasketWithItems } from "@/lib/baskets"
import { useEditorStore } from "@/lib/editor-store"
import { makeDefaultProductState } from "@/lib/flyer"
import { enrichProductLocale, getProductLocaleCatalog } from "@/lib/product-locale-enrichment"
import type { Product, ProductState } from "@/lib/types"

function basketItemToProduct(item: BasketItem, index: number, localeCatalog = getProductLocaleCatalog()): Product {
  return enrichProductLocale({
    id: `basket-${item.basket_id}-${item.id ?? index}`,
    name: item.product_name,
    sale_price: item.price ?? 0,
    regular_price: item.mrp ?? null,
    unit: item.unit ?? null,
    image_url: item.image_url ?? null,
    image_bank_id: item.image_bank_id ?? null,
    image_source: "bank",
  }, { image_bank_id: item.image_bank_id, name: item.product_name }, localeCatalog)
}

function basketItemToState(item: BasketItem, index: number, productId: string): ProductState {
  const base = makeDefaultProductState(productId, index)
  return {
    ...base,
    override: {
      ...base.override,
      name: item.product_name,
      sale_price: item.price ?? undefined,
      regular_price: item.mrp ?? undefined,
      unit: item.unit ?? undefined,
      image_url: item.image_url ?? undefined,
    },
  }
}

export function LoadBasketControl() {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [baskets, setBaskets] = useState<BasketSummary[]>([])
  const [loadingId, setLoadingId] = useState<string | null>(null)
  const recent = typeof window !== "undefined" ? getRecentBasket() : null

  const setProducts = useEditorStore((state) => state.setProducts)
  const setProductStates = useEditorStore((state) => state.setProductStates)
  const updateZones = useEditorStore((state) => state.updateZones)

  useEffect(() => {
    if (!open || baskets.length > 0) return
    setLoading(true)
    cachedQuery(buildQueryCacheKey({ route: "/api/baskets", storeId: "current" }), async () => {
      const response = await fetch("/api/baskets")
      if (!response.ok) return []
      const data = await response.json()
      return (data.baskets ?? []) as BasketSummary[]
    })
      .then(setBaskets)
      .finally(() => setLoading(false))
  }, [open, baskets.length])

  async function loadBasket(summary: BasketSummary) {
    setLoadingId(summary.id)
    try {
      const basket = await cachedQuery(
        buildQueryCacheKey({ route: `/api/baskets/${summary.id}`, storeId: "current" }),
        async () => {
          const response = await fetch(`/api/baskets/${summary.id}`)
          if (!response.ok) throw new Error("Could not load basket")
          const data = await response.json()
          return data.basket as BasketWithItems
        }
      )
      const items = basket.items ?? []
      if (items.length === 0) {
        toast.error("Basket is empty")
        return
      }

      const localeCatalog = getProductLocaleCatalog()
      const products = items.map((item, index) => basketItemToProduct(item, index, localeCatalog))
      const states = items.map((item, index) => basketItemToState(item, index, products[index].id))
      const productIds = products.map((product) => product.id)
      const basketGridLayout = createBasketGridLayout(products.length)

      setProducts(products)
      setProductStates(states)
      updateZones((zones) => ({
        ...zones,
        productGrid: {
          ...zones.productGrid,
          productIds,
          productCount: products.length,
          gridLayoutType: "uniform_5x3",
          grid_layout: basketGridLayout,
        },
      }))

      rememberRecentBasket(basket)
      toast.success(`Loaded ${products.length} products from "${summary.name}"`)
      setOpen(false)
    } catch {
      toast.error("Could not load basket")
    } finally {
      setLoadingId(null)
    }
  }

  return (
    <Card className="gap-3 rounded-lg p-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Product Basket</div>
          <div className="text-sm font-bold">Load a saved list</div>
        </div>
        <Link
          href="/baskets"
          title="Manage baskets"
          className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
        >
          <Settings2 className="size-4" aria-hidden /> Manage
        </Link>
      </div>

      {recent ? (
        <p className="text-xs text-muted-foreground">
          Recent: <span className="font-semibold text-foreground">{recent.name}</span>
        </p>
      ) : null}

      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <Button type="button" variant="outline" className="justify-between">
              <span className="inline-flex items-center gap-2">
                <ShoppingBasket data-testid="load-basket-icon" className="size-4 text-emerald-600" aria-hidden /> Load Basket
              </span>
              <ChevronDown className="size-4" aria-hidden />
            </Button>
          }
        />
        <PopoverContent align="start" className="w-80">
          {loading ? (
            <div className="flex items-center gap-2 px-1 py-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" aria-hidden /> Loading baskets...
            </div>
          ) : baskets.length === 0 ? (
            <div className="grid gap-2 px-1 py-2 text-sm">
              <p className="text-muted-foreground">No baskets yet.</p>
              <Link
                href="/baskets/new"
                className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
              >
                Create your first basket
              </Link>
            </div>
          ) : (
            <div className="grid gap-1">
              {baskets.map((basket) => (
                <button
                  key={basket.id}
                  type="button"
                  onClick={() => void loadBasket(basket)}
                  disabled={loadingId === basket.id}
                  className="flex items-center justify-between gap-2 rounded-[8px] px-2 py-2 text-left text-sm transition hover:bg-muted disabled:opacity-60"
                >
                  <span>
                    <span className="block font-semibold">{basket.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {basket.item_count} {basket.item_count === 1 ? "product" : "products"}
                    </span>
                  </span>
                  {loadingId === basket.id ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
                </button>
              ))}
            </div>
          )}
        </PopoverContent>
      </Popover>
    </Card>
  )
}
