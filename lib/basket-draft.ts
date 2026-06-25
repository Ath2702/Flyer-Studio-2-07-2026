"use client"

export const BASKET_DRAFT_STORAGE_PREFIX = "flayer:basket-draft:new"
const LEGACY_BASKET_DRAFT_STORAGE_PREFIX = "flyer:basket-draft:new"

export interface BasketDraftProduct {
  product_name: string
  price: string
  mrp: string
  unit: string
  image_url: string | null
  thumb_url?: string | null
  image_bank_id: string | null
}

export interface BasketDraft {
  name: string
  selected_product_ids: string[]
  selected_products: BasketDraftProduct[]
  updated_at: string
}

export function basketDraftKey(storeId = "local-device") {
  return `${BASKET_DRAFT_STORAGE_PREFIX}:${storeId || "local-device"}`
}

function legacyBasketDraftKey(storeId = "local-device") {
  return `${LEGACY_BASKET_DRAFT_STORAGE_PREFIX}:${storeId || "local-device"}`
}

function storage() {
  if (typeof window === "undefined") return null
  try {
    return window.localStorage
  } catch {
    return null
  }
}

function productIdForDraft(item: BasketDraftProduct, index: number) {
  return item.image_bank_id || item.image_url || `custom:${index}:${item.product_name.trim().toLowerCase()}`
}

function normalizeProducts(products: BasketDraftProduct[]) {
  return products.filter((item) => item.product_name.trim() || item.image_url || item.image_bank_id)
}

export function writeBasketDraft(
  draft: { name?: string; selected_products: BasketDraftProduct[] },
  storeId?: string
): BasketDraft | null {
  const selectedProducts = normalizeProducts(draft.selected_products)
  if (selectedProducts.length === 0) {
    clearBasketDraft(storeId)
    return null
  }

  const next: BasketDraft = {
    name: draft.name ?? "",
    selected_products: selectedProducts,
    selected_product_ids: selectedProducts.map(productIdForDraft),
    updated_at: new Date().toISOString(),
  }

  const target = storage()
  if (!target) return next

  try {
    target.setItem(basketDraftKey(storeId), JSON.stringify(next))
  } catch {
    // Local draft storage can be unavailable in private/sandboxed contexts.
  }

  return next
}

export function readBasketDraft(storeId?: string): BasketDraft | null {
  const target = storage()
  if (!target) return null

  try {
    const raw = target.getItem(basketDraftKey(storeId)) ?? target.getItem(legacyBasketDraftKey(storeId))
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<BasketDraft>
    const selectedProducts = Array.isArray(parsed.selected_products)
      ? normalizeProducts(parsed.selected_products as BasketDraftProduct[])
      : []
    if (selectedProducts.length === 0) return null

    return {
      name: typeof parsed.name === "string" ? parsed.name : "",
      selected_products: selectedProducts,
      selected_product_ids: Array.isArray(parsed.selected_product_ids)
        ? parsed.selected_product_ids.filter((id): id is string => typeof id === "string" && id.length > 0)
        : selectedProducts.map(productIdForDraft),
      updated_at: typeof parsed.updated_at === "string" ? parsed.updated_at : "",
    }
  } catch {
    return null
  }
}

export function clearBasketDraft(storeId?: string) {
  const target = storage()
  if (!target) return

  try {
    target.removeItem(basketDraftKey(storeId))
    target.removeItem(legacyBasketDraftKey(storeId))
  } catch {
    // ignore
  }
}
