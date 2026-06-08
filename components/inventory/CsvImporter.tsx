"use client"

import { DragEvent, useMemo, useState } from "react"
import Papa from "papaparse"
import { Upload } from "lucide-react"
import { useRouter } from "next/navigation"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { saveInventoryProducts } from "@/lib/inventory-store"
import type { Product } from "@/lib/types"

const targetFields = [
  { key: "name", label: "Product Name", hints: ["name", "product", "item"] },
  { key: "name_mr", label: "Marathi Name", hints: ["name_mr", "marathi name", "मराठी नाव", "मराठी"] },
  { key: "sku", label: "SKU", hints: ["sku", "barcode", "code"] },
  { key: "category", label: "Category", hints: ["category", "department", "group"] },
  { key: "category_mr", label: "Marathi Category", hints: ["category_mr", "marathi category"] },
  { key: "regular_price", label: "MRP", hints: ["mrp", "regular", "price before", "list"] },
  { key: "sale_price", label: "Sale Price", hints: ["sale", "offer", "selling", "price"] },
  { key: "unit", label: "Unit", hints: ["unit", "pack", "size", "weight"] },
  { key: "unit_mr", label: "Marathi Unit", hints: ["unit_mr", "marathi unit", "मराठी युनिट"] },
  { key: "image_url", label: "Image URL", hints: ["image", "image_url", "photo", "url"] },
] as const

type TargetField = (typeof targetFields)[number]["key"]

function normalizeHeader(value: string) {
  return value.toLowerCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim()
}

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

function numericValue(value: string | undefined): number | null {
  if (!value) return null
  const parsed = Number(value.replace(/[^\d.-]/g, ""))
  return Number.isFinite(parsed) ? parsed : null
}

function guessMapping(headers: string[]) {
  const used = new Set<string>()

  return targetFields.reduce<Record<TargetField, string>>((mapping, field) => {
    const exactKey = normalizeHeader(field.key)
    const exact = headers.find((header) => !used.has(header) && normalizeHeader(header) === exactKey)
    const match =
      exact ??
      headers.find((header) => {
        if (used.has(header)) return false
        const normalized = normalizeHeader(header)
        return field.hints.some((hint) => normalized.includes(normalizeHeader(hint)))
      })
    mapping[field.key] = match ?? ""
    if (match) used.add(match)
    return mapping
  }, {} as Record<TargetField, string>)
}

export function CsvImporter() {
  const router = useRouter()
  const [rows, setRows] = useState<Record<string, string>[]>([])
  const [headers, setHeaders] = useState<string[]>([])
  const [mapping, setMapping] = useState<Record<TargetField, string>>(guessMapping([]))

  const previewRows = useMemo(() => rows.slice(0, 5), [rows])

  function parseFile(file: File) {
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (result) => {
        const nextRows = result.data.filter((row) => Object.values(row).some(Boolean)).slice(0, 25)
        const nextHeaders = result.meta.fields ?? Object.keys(nextRows[0] ?? {})
        setRows(nextRows)
        setHeaders(nextHeaders)
        setMapping(guessMapping(nextHeaders))
      },
    })
  }

  function onDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault()
    const file = event.dataTransfer.files?.[0]
    if (file) parseFile(file)
  }

  function mappedValue(row: Record<string, string>, field: TargetField) {
    const header = mapping[field]
    return header ? row[header]?.trim() : ""
  }

  function mapRowsToProducts(): Product[] {
    return rows.reduce<Product[]>((products, row, index) => {
      const name = mappedValue(row, "name")
      if (!name) return products

      const sku = mappedValue(row, "sku") || null
      const regularPrice = numericValue(mappedValue(row, "regular_price"))
      const salePrice = numericValue(mappedValue(row, "sale_price")) ?? regularPrice ?? 0
      const imageUrl = mappedValue(row, "image_url") || null
      const idStem = slugify(sku || name) || `row-${index + 1}`

      products.push({
        id: `csv-${idStem}-${index + 1}`,
        name,
        name_mr: mappedValue(row, "name_mr") || null,
        sku,
        category: mappedValue(row, "category") || null,
        category_mr: mappedValue(row, "category_mr") || null,
        regular_price: regularPrice,
        sale_price: salePrice,
        unit: mappedValue(row, "unit") || null,
        unit_mr: mappedValue(row, "unit_mr") || null,
        image_url: imageUrl,
        image_source: imageUrl ? "custom-upload" : null,
        is_custom_image: Boolean(imageUrl),
        updated_at: new Date().toISOString(),
      })

      return products
    }, [])
  }

  function confirmImport() {
    const products = mapRowsToProducts()
    if (!products.length) return
    saveInventoryProducts(products)
    router.push("/inventory")
  }

  return (
    <Card>
      <CardContent className="grid gap-4 p-6">
        <label
          className="flex min-h-48 cursor-pointer flex-col items-center justify-center rounded-[8px] border-2 border-dashed bg-slate-50 text-center"
          onDragOver={(event) => event.preventDefault()}
          onDrop={onDrop}
        >
          <Upload className="mb-3 size-8 text-muted-foreground" />
          <div className="font-semibold">Drop CSV or Excel file here</div>
          <div className="text-sm text-muted-foreground">CSV parsing is active; Excel import uses the same mapping screen.</div>
          <input
            data-testid="csv-dropzone"
            type="file"
            accept=".csv,.xls,.xlsx"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0]
              if (file) parseFile(file)
            }}
          />
        </label>

        {headers.length ? (
          <div className="grid gap-4 rounded-[8px] border bg-background p-4">
            <div>
              <div className="text-lg font-black">Column Mapping</div>
              <p className="text-sm text-muted-foreground">Auto-guessed mappings are selected below. Adjust any field before importing.</p>
              <p className="mt-1 text-sm font-semibold" data-testid="csv-row-count">{rows.length} rows detected</p>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {targetFields.map((field) => (
                <label key={field.key} className="grid gap-2 text-sm font-semibold">
                  {field.label}
                  <select
                    className="h-9 rounded-[8px] border bg-background px-3 text-sm"
                    value={mapping[field.key]}
                    onChange={(event) => setMapping((current) => ({ ...current, [field.key]: event.target.value }))}
                  >
                    <option value="">Not mapped</option>
                    {headers.map((header) => (
                      <option key={header} value={header}>
                        {header}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          </div>
        ) : null}

        {previewRows.length ? (
          <div className="overflow-auto rounded-[8px] border">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  {headers.slice(0, 6).map((header) => (
                    <th key={header} className="p-2 text-left font-semibold">
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {previewRows.map((row, index) => (
                  <tr key={index} data-testid="csv-preview-row" className="border-b">
                    {headers.slice(0, 6).map((header) => (
                      <td key={header} className="p-2">
                        {row[header]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        <Button data-testid="confirm-import" disabled={!rows.length} onClick={confirmImport}>Confirm Import</Button>
      </CardContent>
    </Card>
  )
}
