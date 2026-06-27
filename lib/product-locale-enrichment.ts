"use client"

import { findInventoryMatch, type PriceMemoryQuery } from "@/lib/inventory-price-memory"
import { getInventoryProducts } from "@/lib/inventory-store"
import { sampleProducts } from "@/lib/sample-data"
import type { Product } from "@/lib/types"

type ProductLocaleQuery = Pick<PriceMemoryQuery, "image_bank_id" | "name" | "brand" | "sku" | "barcode">

function clean(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null
}

export function getProductLocaleCatalog(): Product[] {
  return getInventoryProducts(sampleProducts)
}

export function enrichProductLocale<T extends Product>(
  product: T,
  query: Partial<ProductLocaleQuery> = product,
  catalog: Product[] = getProductLocaleCatalog()
): T {
  const name = clean(query.name) ?? clean(product.name)
  if (!name) return product

  const match = findInventoryMatch(catalog, {
    image_bank_id: clean(query.image_bank_id) ?? clean(product.image_bank_id),
    sku: clean(query.sku) ?? clean(product.sku),
    barcode: clean(query.barcode) ?? clean(product.barcode),
    brand: clean(query.brand),
    name,
  })
  if (!match) return product

  const nameMr = product.name_mr ?? match.name_mr ?? null
  const unitMr = product.unit_mr ?? match.unit_mr ?? null
  const categoryMr = product.category_mr ?? match.category_mr ?? null
  if (nameMr === product.name_mr && unitMr === product.unit_mr && categoryMr === product.category_mr) {
    return product
  }

  return {
    ...product,
    name_mr: nameMr,
    unit_mr: unitMr,
    category_mr: categoryMr,
  }
}
