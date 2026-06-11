import { toast } from "sonner"

import { rememberRecentBasket } from "@/lib/basket-storage"
import { makeDefaultProductState } from "@/lib/flyer"
import type { BasketItem, BasketSummary, BasketWithItems } from "@/lib/baskets"
import type { FlyerZones, Product, ProductState } from "@/lib/types"

function basketItemToProduct(item: BasketItem, index: number): Product {
  return {
    id: `basket-${item.basket_id}-${item.id ?? index}`,
    name: item.product_name,
    sale_price: item.price ?? 0,
    regular_price: item.mrp ?? null,
    unit: item.unit ?? null,
    image_url: item.image_url ?? null,
    image_source: "bank",
  }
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

export interface EditorActions {
  setProducts: (products: Product[]) => void
  setProductStates: (states: ProductState[]) => void
  updateZones: (recipe: (zones: FlyerZones) => FlyerZones) => void
}

export async function loadBasketIntoEditor(
  summary: BasketSummary,
  actions: EditorActions
): Promise<boolean> {
  const response = await fetch(`/api/baskets/${summary.id}`)
  if (!response.ok) {
    toast.error("Could not load basket")
    return false
  }
  const data = await response.json()
  const basket = data.basket as BasketWithItems
  const items = basket.items ?? []
  if (items.length === 0) {
    toast.error("Basket is empty")
    return false
  }

  const products = items.map((item, index) => basketItemToProduct(item, index))
  const states = items.map((item, index) => basketItemToState(item, index, products[index].id))

  actions.setProducts(products)
  actions.setProductStates(states)
  actions.updateZones((zones) => ({
    ...zones,
    productGrid: {
      ...zones.productGrid,
      productIds: products.map((product) => product.id),
      productCount: products.length,
    },
  }))

  rememberRecentBasket(basket)
  toast.success(`Loaded ${products.length} products from "${summary.name}"`)
  return true
}
