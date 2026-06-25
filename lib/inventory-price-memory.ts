// Inventory-first price memory.
//
// When an owner prices a product once (in a basket or via CSV import) we
// remember that price on their store inventory so the next basket auto-fills
// it. Everything here is deterministic — no AI — and operates on the
// localStorage inventory store the Inventory page already uses.

import { getInventoryProducts, getLastInventorySaveStatus, readStoredInventoryProducts, saveInventoryProducts } from "@/lib/inventory-store"
import { namesMatch } from "@/lib/product-normalize"
import { sampleProducts } from "@/lib/sample-data"
import type { Product } from "@/lib/types"

export interface PriceMemoryQuery {
  image_bank_id?: string | null
  sku?: string | null
  barcode?: string | null
  name: string
  brand?: string | null
}

export interface PriceMemoryValue {
  sale_price: number | null
  mrp: number | null
  unit: string | null
}

export interface RememberPriceInput extends PriceMemoryQuery {
  sale_price?: number | null
  mrp?: number | null
  unit?: string | null
  image_url?: string | null
  category?: string | null
  /** Where the price came from. Defaults to "manual" (basket edit). */
  source?: "manual" | "import"
}

export interface RememberPriceResult {
  next: Product[]
  updated: boolean
  created: boolean
  product: Product | null
}

function cleanString(value: unknown): string | null {
  if (typeof value !== "string") return null
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

export function isValidPrice(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0
}

/**
 * Find the inventory product a basket pick / CSV row refers to.
 * Priority: image_bank_id → barcode → SKU → normalized name (+brand).
 * Returns null when nothing matches confidently.
 */
export function findInventoryMatch(inventory: Product[], query: PriceMemoryQuery): Product | null {
  const bankId = cleanString(query.image_bank_id)
  if (bankId) {
    const match = inventory.find((product) => cleanString(product.image_bank_id) === bankId)
    if (match) return match
  }

  const barcode = cleanString(query.barcode)
  if (barcode) {
    const match = inventory.find((product) => cleanString(product.barcode) === barcode)
    if (match) return match
  }

  const sku = cleanString(query.sku)
  if (sku) {
    const lowered = sku.toLowerCase()
    const match = inventory.find((product) => cleanString(product.sku)?.toLowerCase() === lowered)
    if (match) return match
  }

  const composedName = [query.brand, query.name].filter(Boolean).join(" ")
  const byName = inventory.find((product) => namesMatch(product.name, composedName) || namesMatch(product.name, query.name))
  return byName ?? null
}

/**
 * Look up a remembered price for a product. Returns null when there is no
 * match or the matched item carries no usable price/unit.
 */
export function lookupInventoryPrice(inventory: Product[], query: PriceMemoryQuery): PriceMemoryValue | null {
  const match = findInventoryMatch(inventory, query)
  if (!match) return null

  const salePrice = isValidPrice(match.sale_price) ? match.sale_price : null
  const mrp = isValidPrice(match.regular_price) ? (match.regular_price as number) : null
  const unit = cleanString(match.unit)

  if (salePrice == null && mrp == null && !unit) return null
  return { sale_price: salePrice, mrp, unit }
}

function makeInventoryId(input: RememberPriceInput): string {
  const stem =
    cleanString(input.barcode) ||
    cleanString(input.sku) ||
    cleanString(input.image_bank_id) ||
    cleanString(input.name) ||
    "product"
  const slug = stem
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
  return `inv-${slug || "product"}-${Math.random().toString(36).slice(2, 8)}`
}

/**
 * Remember a price against store inventory. Pure: returns the next inventory
 * array plus what happened. Rules:
 * - never overwrite an existing valid price/MRP/unit with a blank value
 * - only update fields the caller actually provided and that are valid
 * - a new inventory item is created only when a valid sale price is provided
 * - sets price_source + last_price_updated_at on any change
 */
export function rememberInventoryPrice(inventory: Product[], input: RememberPriceInput): RememberPriceResult {
  const name = cleanString(input.name)
  const validSale = isValidPrice(input.sale_price) ? (input.sale_price as number) : null
  const validMrp = isValidPrice(input.mrp) ? (input.mrp as number) : null
  const unit = cleanString(input.unit)
  const source = input.source ?? "manual"
  const now = new Date().toISOString()

  // Nothing worth remembering.
  if (validSale == null && validMrp == null && !unit) {
    return { next: inventory, updated: false, created: false, product: null }
  }

  const match = name ? findInventoryMatch(inventory, input) : null

  if (match) {
    const patched: Product = { ...match }
    let changed = false

    if (validSale != null && patched.sale_price !== validSale) {
      patched.sale_price = validSale
      changed = true
    }
    if (validMrp != null && patched.regular_price !== validMrp) {
      patched.regular_price = validMrp
      changed = true
    }
    if (unit && cleanString(patched.unit) !== unit) {
      patched.unit = unit
      changed = true
    }
    // Backfill linking + image so future picks resolve faster.
    const bankId = cleanString(input.image_bank_id)
    if (bankId && !cleanString(patched.image_bank_id)) {
      patched.image_bank_id = bankId
      changed = true
    }
    const imageUrl = cleanString(input.image_url)
    if (imageUrl && !cleanString(patched.image_url)) {
      patched.image_url = imageUrl
      changed = true
    }
    // Backfill the category when the existing inventory row has none, so a
    // product first saved without one gets organized on a later edit.
    const category = cleanString(input.category)
    if (category && !cleanString(patched.category)) {
      patched.category = category
      changed = true
    }

    if (!changed) {
      return { next: inventory, updated: false, created: false, product: match }
    }

    patched.price_source = source
    patched.last_price_updated_at = now
    patched.updated_at = now

    const next = inventory.map((product) => (product.id === match.id ? patched : product))
    return { next, updated: true, created: false, product: patched }
  }

  // No match: only create when we have a valid sale price (a product needs one).
  if (!name || validSale == null) {
    return { next: inventory, updated: false, created: false, product: null }
  }

  const created: Product = {
    id: makeInventoryId(input),
    name,
    sku: cleanString(input.sku),
    barcode: cleanString(input.barcode),
    category: cleanString(input.category),
    regular_price: validMrp,
    sale_price: validSale,
    unit,
    image_url: cleanString(input.image_url),
    image_bank_id: cleanString(input.image_bank_id),
    image_source: cleanString(input.image_url) ? "custom-upload" : null,
    is_custom_image: Boolean(cleanString(input.image_url)),
    price_source: source,
    last_price_updated_at: now,
    updated_at: now,
  }

  return { next: [created, ...inventory], updated: false, created: true, product: created }
}

// ---------------------------------------------------------------------------
// localStorage bridges (client-only). These read the merged inventory the
// Inventory page shows and persist changes back through inventory-store.
// ---------------------------------------------------------------------------

function readInventory(): Product[] {
  return getInventoryProducts(sampleProducts)
}

export function lookupPriceFromInventory(query: PriceMemoryQuery): PriceMemoryValue | null {
  return lookupInventoryPrice(readInventory(), query)
}

export function rememberPriceToInventory(input: RememberPriceInput): { updated: boolean; created: boolean; saved: boolean } {
  // Write against the OWNER's stored products only — never the merged sample
  // base. Saving the merged base back was baking thousands of base rows into
  // localStorage and overflowing the ~5MB quota. The base is re-merged at read
  // time by getInventoryProducts, so storage only needs the user's own entries.
  const { next, updated, created } = rememberInventoryPrice(readStoredInventoryProducts(), input)
  if (!updated && !created) return { updated, created, saved: true }
  saveInventoryProducts(next)
  return { updated, created, saved: getLastInventorySaveStatus().ok }
}
