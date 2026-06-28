// Flyer → inventory sync.
//
// When a shopkeeper edits a product on a flyer (sale price, MRP, name, unit or
// image) we remember those values on their store inventory so they never have
// to re-type the same prices on the next flyer. This is the write-side companion
// to the basket price memory — it resolves the EFFECTIVE values from the flyer
// (base product + per-product override) and routes them through the same
// deterministic `rememberPriceToInventory` bridge, adding a category so the
// Inventory module stays organized.

import { getProductPriceValues } from "@/lib/discount"
import { inferProductCategory } from "@/lib/inventory-category"
import { rememberPriceToInventory, type RememberPriceInput } from "@/lib/inventory-price-memory"
import type { Product, ProductState } from "@/lib/types"

function clean(value: unknown): string | null {
  if (typeof value !== "string") return null
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

/**
 * Resolve the inventory remember-input for a flyer product. Pure: combines the
 * base product with its per-product override (the flyer's edited values win) and
 * fills in a category (the product's own, else inferred from the name).
 */
export function resolveFlyerInventoryInput(product: Product, state?: ProductState | null): RememberPriceInput {
  const name = clean(state?.override?.name) ?? clean(product.name) ?? ""
  const { salePrice, mrp, unit } = getProductPriceValues(product, state)
  // Prefer a user-chosen image (upload / image-bank pick) over the catalog image.
  const image_url =
    clean(state?.custom_image_url) ??
    clean(state?.override?.custom_image_url) ??
    clean(state?.override?.image_url) ??
    clean(product.image_url)
  const category = clean(product.category) ?? inferProductCategory(name)

  return {
    image_bank_id: clean(state?.image_bank_id) ?? clean(product.image_bank_id),
    sku: clean(product.sku),
    barcode: clean(product.barcode),
    name,
    sale_price: salePrice > 0 ? salePrice : null,
    mrp: mrp > 0 ? mrp : null,
    unit: clean(unit),
    image_url,
    category,
    source: "manual",
  }
}

/**
 * Best-effort: remember a flyer product's edited values to store inventory.
 * Never throws — a localStorage quota or any failure must not break editing.
 * A new inventory row is only created when a valid sale price exists; otherwise
 * existing rows are matched and their price/MRP/unit/image/category backfilled.
 */
export function syncFlyerProductToInventory(
  product: Product | null | undefined,
  state?: ProductState | null
): { updated: boolean; created: boolean; saved: boolean } {
  if (!product) return { updated: false, created: false, saved: false }
  try {
    const input = resolveFlyerInventoryInput(product, state)
    if (!input.name) return { updated: false, created: false, saved: false }
    return rememberPriceToInventory(input)
  } catch {
    return { updated: false, created: false, saved: false }
  }
}
