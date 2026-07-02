import { toast } from "sonner"

import { createBasketGridLayout } from "@/lib/basket-grid-layout"
import { rememberRecentBasket } from "@/lib/basket-storage"
import { makeDefaultProductState } from "@/lib/flyer"
import { enrichProductLocale, getProductLocaleCatalog } from "@/lib/product-locale-enrichment"
import type { BasketItem, BasketSummary, BasketWithItems } from "@/lib/baskets"
import type { FlyerZones, Product, ProductState } from "@/lib/types"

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

export interface EditorActions {
  setProducts: (products: Product[]) => void
  setProductStates: (states: ProductState[]) => void
  updateZones: (recipe: (zones: FlyerZones) => FlyerZones) => void
  /**
   * Optional: persist immediately after the basket is loaded so the
   * basket-loaded product_states reach the flyer row right away (not 800ms
   * later via autosave) and survive a hard refresh. Returns remote-save success.
   */
  save?: () => Promise<boolean>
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

  // Preserve basket slot order. Each item carries its own full product data into
  // the ProductState override so it round-trips through flyers.product_states.
  const localeCatalog = getProductLocaleCatalog()
  const products = items.map((item, index) => basketItemToProduct(item, index, localeCatalog))
  const states = items.map((item, index) => basketItemToState(item, index, products[index].id))
  const productIds = products.map((product) => product.id)
  const basketGridLayout = createBasketGridLayout(products.length)

  actions.setProducts(products)
  actions.setProductStates(states)
  actions.updateZones((zones) => ({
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

  // Persist basket products to the flyer row immediately so a hard refresh keeps
  // them (product_states is the source of truth on reload).
  if (actions.save) {
    const savingToast = toast.loading("Saving basket products…")
    try {
      const saved = await actions.save()
      toast.dismiss(savingToast)
      if (saved) {
        toast.success("Saved")
      } else {
        // Remote save did not confirm — the local draft fallback still holds the
        // products, so the user does not lose work.
        toast.message("Saved locally — will sync when back online.")
      }
    } catch {
      toast.dismiss(savingToast)
      toast.error("Could not save basket products to the flyer. Your changes are kept locally.")
    }
  }

  return true
}
