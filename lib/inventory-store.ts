"use client"

import React from "react"

import type { Product } from "@/lib/types"

export const INVENTORY_PRODUCTS_KEY = "shelfsnap_inventory_products_v1"
const INVENTORY_CHANGED_EVENT = "inventory-products-changed"

function readStoredProducts(): Product[] {
  if (typeof window === "undefined") return []
  try {
    const raw = localStorage.getItem(INVENTORY_PRODUCTS_KEY)
    const parsed = raw ? (JSON.parse(raw) as Product[]) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function dispatchInventoryChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(INVENTORY_CHANGED_EVENT))
  }
}

// The owner's saved inventory only (no sample/demo base merged in). Used by CSV
// import so a fresh import writes exactly the imported rows.
export function readStoredInventoryProducts(): Product[] {
  return readStoredProducts()
}

export function getInventoryProducts(baseProducts: Product[]): Product[] {
  const stored = readStoredProducts()
  if (!stored.length) return baseProducts

  const baseById = new Map(baseProducts.map((product) => [product.id, product]))
  const storedIds = new Set<string>()
  const mergedStored = stored.map((product) => {
    storedIds.add(product.id)
    return { ...(baseById.get(product.id) ?? {}), ...product } as Product
  })
  const missingBase = baseProducts.filter((product) => !storedIds.has(product.id))

  return [...mergedStored, ...missingBase]
}

function isQuotaError(error: unknown) {
  return (
    error instanceof DOMException &&
    (error.name === "QuotaExceededError" || error.name === "NS_ERROR_DOM_QUOTA_REACHED" || error.code === 22)
  )
}

// Persist inventory products. NEVER throws — a full localStorage quota must not
// crash basket save / CSV import. Returns the products (back-compat) and exposes
// the last write status via `getLastSaveStatus()` for callers that care.
let lastSaveStatus: { ok: boolean; error?: string } = { ok: true }
export function getLastInventorySaveStatus() {
  return lastSaveStatus
}

// A stored entry is worth keeping only if it carries the owner's own data
// (a remembered price or any explicit pricing signal). Entries without it are
// base/catalog rows that earlier versions wrongly baked into storage — they are
// safely re-merged from the base catalog at read time, so we can drop them to
// reclaim quota.
function hasOwnerValue(p: Product): boolean {
  return Boolean(
    p?.price_source ||
      p?.last_price_updated_at ||
      p?.is_custom_image ||
      (typeof p?.sale_price === "number" && p.sale_price > 0) ||
      (p as { mrp?: number | null })?.mrp ||
      (p?.unit && String(p.unit).trim())
  )
}

export function saveInventoryProducts(products: Product[]) {
  if (typeof window === "undefined") return products
  try {
    localStorage.setItem(INVENTORY_PRODUCTS_KEY, JSON.stringify(products))
    lastSaveStatus = { ok: true }
    dispatchInventoryChanged()
    return products
  } catch (error) {
    if (isQuotaError(error)) {
      // Reclaim space: drop baked-in base copies (no owner value), keep overrides.
      const pruned = products.filter(hasOwnerValue)
      if (pruned.length < products.length) {
        try {
          localStorage.setItem(INVENTORY_PRODUCTS_KEY, JSON.stringify(pruned))
          lastSaveStatus = { ok: true }
          dispatchInventoryChanged()
          if (typeof console !== "undefined") {
            console.warn(`[inventory-store] localStorage quota hit — pruned ${products.length - pruned.length} base rows; kept ${pruned.length} owner entries.`)
          }
          return pruned
        } catch {
          /* fall through to graceful failure */
        }
      }
    }
    lastSaveStatus = { ok: false, error: isQuotaError(error) ? "quota-exceeded" : "write-failed" }
    // Swallow: callers (basket save, CSV import) must keep working even if the
    // local price memory can't be persisted. The data lives server-side anyway.
    if (typeof console !== "undefined") {
      console.warn("[inventory-store] Could not persist inventory products (kept in-memory only):", error)
    }
  }
  return products
}

export function upsertInventoryProduct(product: Product) {
  const current = readStoredProducts()
  const exists = current.some((item) => item.id === product.id)
  const next = exists ? current.map((item) => (item.id === product.id ? product : item)) : [product, ...current]
  saveInventoryProducts(next)
  return product
}

export function useInventoryProducts(baseProducts: Product[]) {
  const [products, setProducts] = React.useState<Product[]>(() => getInventoryProducts(baseProducts))

  React.useEffect(() => {
    const handler = () => setProducts(getInventoryProducts(baseProducts))
    window.addEventListener(INVENTORY_CHANGED_EVENT, handler)
    window.addEventListener("storage", handler)
    return () => {
      window.removeEventListener(INVENTORY_CHANGED_EVENT, handler)
      window.removeEventListener("storage", handler)
    }
  }, [baseProducts])

  return [products, saveInventoryProducts] as const
}
