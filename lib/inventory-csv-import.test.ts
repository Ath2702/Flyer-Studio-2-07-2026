import { describe, expect, it } from "vitest"

import { guessColumnMapping, mapRows, parsePriceValue } from "@/lib/inventory-csv-helpers"
import { buildImportPlan, type CsvMappedRow } from "@/lib/inventory-csv-import"
import type { Product } from "@/lib/types"

function existingInventory(): Product[] {
  return [
    {
      id: "inv-parle-g",
      name: "Parle-G 800g",
      sku: "PARLEG800",
      barcode: "8901234567890",
      regular_price: 60,
      sale_price: 52,
      unit: "800g",
    },
  ]
}

describe("parsePriceValue", () => {
  it("parses currency-formatted numbers", () => {
    expect(parsePriceValue("₹50")).toBe(50)
    expect(parsePriceValue("Rs 1,250.50")).toBe(1250.5)
    expect(parsePriceValue("")).toBeNull()
    expect(parsePriceValue("abc")).toBeNull()
  })
})

describe("guessColumnMapping", () => {
  it("maps common header aliases", () => {
    const mapping = guessColumnMapping(["Item Name", "Selling Price", "Maximum Retail Price", "Pack Size", "EAN", "Item Code"])
    expect(mapping.name).toBe("Item Name")
    expect(mapping.sale_price).toBe("Selling Price")
    expect(mapping.mrp).toBe("Maximum Retail Price")
    expect(mapping.unit).toBe("Pack Size")
    expect(mapping.barcode).toBe("EAN")
    expect(mapping.sku).toBe("Item Code")
  })

  it("does not assign one header to two fields", () => {
    const mapping = guessColumnMapping(["name", "price"])
    expect(mapping.name).toBe("name")
    expect(mapping.sale_price).toBe("price")
    expect(mapping.mrp).toBe("")
  })
})

describe("mapRows", () => {
  it("applies the mapping to raw rows", () => {
    const mapping = guessColumnMapping(["product", "price", "mrp"])
    const mapped = mapRows([{ product: "Sugar", price: "40", mrp: "45" }], mapping)
    expect(mapped[0]).toMatchObject({ name: "Sugar", sale_price: "40", mrp: "45" })
  })
})

describe("buildImportPlan", () => {
  it("updates a matching item and creates new ones", () => {
    const rows: CsvMappedRow[] = [
      { name: "Parle-G 800g", sale_price: "50", mrp: "60", unit: "800g", barcode: "8901234567890" },
      { name: "Maggi Noodles", sale_price: "12", mrp: "14", unit: "70g", sku: "MAGGI70" },
    ]
    const { products, summary } = buildImportPlan(existingInventory(), rows)

    expect(summary.processed).toBe(2)
    expect(summary.updated).toBe(1)
    expect(summary.created).toBe(1)
    expect(summary.skipped).toHaveLength(0)

    const parle = products.find((product) => product.id === "inv-parle-g")
    expect(parle?.sale_price).toBe(50)
    expect(parle?.price_source).toBe("import")
    expect(products.some((product) => product.name === "Maggi Noodles")).toBe(true)
  })

  it("skips rows missing a name or a valid sale price", () => {
    const rows: CsvMappedRow[] = [
      { name: "", sale_price: "10" },
      { name: "No Price Item", sale_price: "" },
      { name: "Bad Price", sale_price: "abc" },
      { name: "Good Item", sale_price: "20" },
    ]
    const { summary } = buildImportPlan([], rows)
    expect(summary.created).toBe(1)
    expect(summary.skipped).toHaveLength(3)
    expect(summary.skipped[0].reason).toMatch(/name/i)
    expect(summary.skipped[1].reason).toMatch(/sale price/i)
  })

  it("flags imported items without an image for review", () => {
    const rows: CsvMappedRow[] = [{ name: "Sugar 1kg", sale_price: "45" }]
    const { summary } = buildImportPlan([], rows)
    expect(summary.needsReview).toHaveLength(1)
    expect(summary.needsReview[0].name).toBe("Sugar 1kg")
  })

  it("does not mutate the existing inventory array", () => {
    const inventory = existingInventory()
    buildImportPlan(inventory, [{ name: "Parle-G 800g", sale_price: "50", barcode: "8901234567890" }])
    expect(inventory[0].sale_price).toBe(52)
  })
})
