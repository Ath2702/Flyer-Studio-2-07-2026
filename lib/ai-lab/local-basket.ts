import { readBasketDraft } from "@/lib/basket-draft"
import type { BasketItem, BasketSummary, BasketWithItems } from "@/lib/baskets"

export const AI_LAB_LOCAL_BASKET_DRAFT_ID = "ai-lab-local-basket-draft"

function parsePrice(value: string) {
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null
}

export function getLocalBasketDraftSummary(): BasketSummary | null {
  const draft = readBasketDraft()
  if (!draft) return null

  const images = draft.selected_products
    .map((product) => product.image_url)
    .filter((url): url is string => Boolean(url))

  return {
    id: AI_LAB_LOCAL_BASKET_DRAFT_ID,
    store_id: "local-device",
    name: draft.name.trim() || "Local basket draft",
    created_at: draft.updated_at || new Date().toISOString(),
    preview_image_url: images[0] ?? null,
    item_count: draft.selected_products.length,
    item_image_urls: images,
  }
}

export function getLocalBasketDraftWithItems(): BasketWithItems | null {
  const draft = readBasketDraft()
  if (!draft) return null

  const items: BasketItem[] = draft.selected_products.slice(0, 15).map((product, index) => ({
    id: `local-draft-item-${index}`,
    basket_id: AI_LAB_LOCAL_BASKET_DRAFT_ID,
    position: index,
    product_name: product.product_name.trim() || `Product ${index + 1}`,
    price: parsePrice(product.price),
    mrp: parsePrice(product.mrp),
    unit: product.unit.trim() || null,
    image_url: product.image_url,
    image_bank_id: product.image_bank_id,
  }))

  return {
    id: AI_LAB_LOCAL_BASKET_DRAFT_ID,
    store_id: "local-device",
    name: draft.name.trim() || "Local basket draft",
    created_at: draft.updated_at || new Date().toISOString(),
    preview_image_url: items.find((item) => item.image_url)?.image_url ?? null,
    items,
  }
}
