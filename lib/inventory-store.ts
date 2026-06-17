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

export function saveInventoryProducts(products: Product[]) {
  if (typeof window === "undefined") return products
  localStorage.setItem(INVENTORY_PRODUCTS_KEY, JSON.stringify(products))
  dispatchInventoryChanged()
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
