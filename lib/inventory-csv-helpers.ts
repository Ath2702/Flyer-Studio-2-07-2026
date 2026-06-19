// Shared, deterministic helpers for inventory CSV import: price parsing,
// id generation, column-alias mapping and the downloadable sample.

import type { CsvMappedRow } from "@/lib/inventory-csv-import"

/** Parse a price-like cell ("₹50", "1,250.00", "Rs 60") into a number or null. */
export function parsePriceValue(value: string | null | undefined): number | null {
  if (value == null) return null
  const cleaned = String(value).replace(/[^\d.-]/g, "")
  if (!cleaned) return null
  const parsed = Number(cleaned)
  return Number.isFinite(parsed) ? parsed : null
}

export function makeInventoryIdFromRow(
  row: { sku?: string | null; barcode?: string | null; name: string },
  index: number
): string {
  const stem = (row.barcode || row.sku || row.name || "row").toString()
  const slug = stem
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
  return `csv-${slug || "row"}-${index + 1}`
}

// Mapping targets and the header aliases that auto-map to them. Aliases are
// matched case-insensitively against normalized headers.
export const CSV_TARGET_FIELDS = [
  { key: "name", label: "Product Name", required: true, aliases: ["product name", "product", "item name", "item", "name", "title"] },
  { key: "name_mr", label: "Marathi Name", aliases: ["name mr", "marathi name", "मराठी नाव", "मराठी"] },
  { key: "brand", label: "Brand", aliases: ["brand", "company", "make"] },
  { key: "category", label: "Category", aliases: ["category", "group", "department", "section"] },
  { key: "category_mr", label: "Marathi Category", aliases: ["category mr", "marathi category"] },
  { key: "sale_price", label: "Sale Price", aliases: ["sale price", "selling price", "offer price", "price", "rate", "sale"] },
  { key: "mrp", label: "MRP", aliases: ["mrp", "maximum retail price", "regular price", "list price"] },
  { key: "unit", label: "Unit / Pack Size", aliases: ["unit", "size", "pack size", "weight", "pack", "qty", "quantity unit"] },
  { key: "unit_mr", label: "Marathi Unit", aliases: ["unit mr", "marathi unit", "मराठी युनिट"] },
  { key: "sku", label: "SKU", aliases: ["sku", "item code", "product code", "code"] },
  { key: "barcode", label: "Barcode", aliases: ["barcode", "ean", "upc", "ean13"] },
  { key: "stock", label: "Stock Qty", aliases: ["stock", "stock quantity", "qty", "quantity", "on hand"] },
  { key: "image_url", label: "Image URL", aliases: ["image url", "image", "photo", "image link", "url"] },
] as const

export type CsvTargetField = (typeof CSV_TARGET_FIELDS)[number]["key"]

export function normalizeHeader(value: string): string {
  return value.toLowerCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim()
}

/** Auto-guess a header → target mapping from the CSV's header row. */
export function guessColumnMapping(headers: string[]): Record<CsvTargetField, string> {
  const used = new Set<string>()
  const mapping = {} as Record<CsvTargetField, string>

  for (const field of CSV_TARGET_FIELDS) {
    const normalizedAliases = field.aliases.map(normalizeHeader)
    // Prefer an exact alias match, then a contains match.
    const exact = headers.find((header) => !used.has(header) && normalizedAliases.includes(normalizeHeader(header)))
    const fuzzy =
      exact ??
      headers.find((header) => {
        if (used.has(header)) return false
        const normalized = normalizeHeader(header)
        return normalizedAliases.some((alias) => normalized.includes(alias) || alias.includes(normalized))
      })
    mapping[field.key] = fuzzy ?? ""
    if (fuzzy) used.add(fuzzy)
  }

  return mapping
}

/** Apply a mapping to raw CSV rows, producing typed mapped rows. */
export function mapRows(rows: Record<string, string>[], mapping: Record<CsvTargetField, string>): CsvMappedRow[] {
  const get = (row: Record<string, string>, field: CsvTargetField) => {
    const header = mapping[field]
    const value = header ? row[header] : ""
    return typeof value === "string" ? value.trim() : ""
  }

  return rows.map((row) => ({
    name: get(row, "name"),
    name_mr: get(row, "name_mr"),
    brand: get(row, "brand"),
    category: get(row, "category"),
    category_mr: get(row, "category_mr"),
    sale_price: get(row, "sale_price"),
    mrp: get(row, "mrp"),
    unit: get(row, "unit"),
    unit_mr: get(row, "unit_mr"),
    sku: get(row, "sku"),
    barcode: get(row, "barcode"),
    stock: get(row, "stock"),
    image_url: get(row, "image_url"),
  }))
}

// Sample CSV offered via "Download sample CSV". Includes the Parle-G QA row.
export const SAMPLE_CSV_CONTENT = [
  "product name,brand,category,sale price,mrp,unit,sku,barcode,stock,image url",
  "Big Parle-G,Parle,Biscuits,50,60,800g,PARLEG800,8901234567890,120,",
  "Aashirvaad Atta,Aashirvaad,Atta & Flour,245,260,5kg,AASH5KG,8901234500011,40,",
  "Amul Butter,Amul,Dairy,56,62,100g,AMULBTR100,8901234500028,200,",
].join("\n")
