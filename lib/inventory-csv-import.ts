// Deterministic CSV → inventory import. No AI.
//
// Given the existing store inventory and a list of mapped CSV rows, decide
// which inventory items to update and which to create, and produce a summary
// the UI can show. Invalid rows are skipped with a clear reason rather than
// silently dropped.

import { findInventoryMatch, isValidPrice } from "@/lib/inventory-price-memory"
import { makeInventoryIdFromRow, parsePriceValue } from "@/lib/inventory-csv-helpers"
import type { Product } from "@/lib/types"

export interface CsvMappedRow {
  name?: string | null
  name_mr?: string | null
  brand?: string | null
  category?: string | null
  category_mr?: string | null
  sale_price?: string | null
  mrp?: string | null
  unit?: string | null
  unit_mr?: string | null
  sku?: string | null
  barcode?: string | null
  stock?: string | null
  image_url?: string | null
}

export interface ImportRowIssue {
  row: number
  name: string
  reason: string
}

export interface ImportSummary {
  processed: number
  updated: number
  created: number
  skipped: ImportRowIssue[]
  needsReview: ImportRowIssue[]
}

export interface ImportResult {
  products: Product[]
  summary: ImportSummary
}

function clean(value: unknown): string | null {
  if (typeof value !== "string") return null
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

/**
 * Build the merged inventory + a summary from mapped CSV rows.
 * `rowOffset` is added to indices for human-friendly 1-based row numbers
 * (defaults to 2 to account for a header row).
 */
export function buildImportPlan(existing: Product[], rows: CsvMappedRow[], rowOffset = 2): ImportResult {
  const working: Product[] = existing.map((product) => ({ ...product }))
  const summary: ImportSummary = { processed: 0, updated: 0, created: 0, skipped: [], needsReview: [] }

  rows.forEach((row, index) => {
    const rowNumber = index + rowOffset
    const name = clean(row.name)
    summary.processed += 1

    if (!name) {
      summary.skipped.push({ row: rowNumber, name: name ?? "(unnamed)", reason: "Missing product name" })
      return
    }

    const salePrice = parsePriceValue(row.sale_price)
    const mrp = parsePriceValue(row.mrp)
    const unit = clean(row.unit)
    const unitMr = clean(row.unit_mr)
    const sku = clean(row.sku)
    const barcode = clean(row.barcode)
    const category = clean(row.category)
    const categoryMr = clean(row.category_mr)
    const nameMr = clean(row.name_mr)
    const imageUrl = clean(row.image_url)
    const composedName = [clean(row.brand), name].filter(Boolean).join(" ")

    if (!isValidPrice(salePrice)) {
      summary.skipped.push({ row: rowNumber, name, reason: "Missing or invalid sale price" })
      return
    }

    const match = findInventoryMatch(working, { name: composedName, sku, barcode })

    if (match) {
      const patched: Product = { ...match }
      patched.name = name
      patched.sale_price = salePrice
      if (isValidPrice(mrp)) patched.regular_price = mrp
      if (unit) patched.unit = unit
      if (unitMr) patched.unit_mr = unitMr
      if (sku) patched.sku = sku
      if (barcode) patched.barcode = barcode
      if (category) patched.category = category
      if (categoryMr) patched.category_mr = categoryMr
      if (nameMr) patched.name_mr = nameMr
      if (imageUrl) {
        patched.image_url = imageUrl
        patched.image_source = "custom-upload"
        patched.is_custom_image = true
      }
      patched.price_source = "import"
      patched.last_price_updated_at = new Date().toISOString()
      patched.updated_at = patched.last_price_updated_at

      const position = working.findIndex((product) => product.id === match.id)
      working[position] = patched
      summary.updated += 1
      if (!clean(patched.image_url)) {
        summary.needsReview.push({ row: rowNumber, name, reason: "No image yet" })
      }
      return
    }

    const created: Product = {
      id: makeInventoryIdFromRow({ sku, barcode, name }, index),
      name,
      name_mr: nameMr,
      sku,
      barcode,
      category,
      category_mr: categoryMr,
      regular_price: isValidPrice(mrp) ? mrp : null,
      sale_price: salePrice,
      unit,
      unit_mr: unitMr,
      image_url: imageUrl,
      image_bank_id: null,
      image_source: imageUrl ? "custom-upload" : null,
      is_custom_image: Boolean(imageUrl),
      price_source: "import",
      last_price_updated_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }
    working.push(created)
    summary.created += 1
    if (!imageUrl) {
      summary.needsReview.push({ row: rowNumber, name, reason: "No image yet" })
    }
  })

  return { products: working, summary }
}
