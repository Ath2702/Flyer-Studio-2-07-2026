"use client"

import { DragEvent, useMemo, useState } from "react"
import Papa from "papaparse"
import { Download, Upload } from "lucide-react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  CSV_TARGET_FIELDS,
  guessColumnMapping,
  mapRows,
  SAMPLE_CSV_CONTENT,
  type CsvTargetField,
} from "@/lib/inventory-csv-helpers"
import { buildImportPlan, type ImportSummary } from "@/lib/inventory-csv-import"
import { readStoredInventoryProducts, saveInventoryProducts } from "@/lib/inventory-store"

function downloadSampleCsv() {
  const blob = new Blob([SAMPLE_CSV_CONTENT], { type: "text/csv;charset=utf-8;" })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = "shelfsnap-inventory-sample.csv"
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export function CsvImporter() {
  const router = useRouter()
  const [rows, setRows] = useState<Record<string, string>[]>([])
  const [headers, setHeaders] = useState<string[]>([])
  const [mapping, setMapping] = useState<Record<CsvTargetField, string>>(guessColumnMapping([]))
  const [summary, setSummary] = useState<ImportSummary | null>(null)

  const previewRows = useMemo(() => rows.slice(0, 5), [rows])

  function parseFile(file: File) {
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (result) => {
        const nextRows = result.data.filter((row) => Object.values(row).some(Boolean))
        const nextHeaders = result.meta.fields ?? Object.keys(nextRows[0] ?? {})
        setRows(nextRows)
        setHeaders(nextHeaders)
        setMapping(guessColumnMapping(nextHeaders))
        setSummary(null)
      },
    })
  }

  function onDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault()
    const file = event.dataTransfer.files?.[0]
    if (file) parseFile(file)
  }

  function confirmImport() {
    if (!rows.length) return
    const existing = readStoredInventoryProducts()
    const mapped = mapRows(rows, mapping)
    const { products, summary: result } = buildImportPlan(existing, mapped)
    saveInventoryProducts(products)
    setSummary(result)
    toast.success(
      `Imported: ${result.created} new, ${result.updated} updated${result.skipped.length ? `, ${result.skipped.length} skipped` : ""}.`
    )
  }

  return (
    <Card>
      <CardContent className="grid gap-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground">
            Upload a product list to update prices in bulk. Matching items are updated; new items are added.
            Bilingual columns (Marathi Name, Marathi Category, Marathi Unit) are supported.
          </p>
          <Button type="button" variant="outline" size="sm" data-testid="download-sample-csv" onClick={downloadSampleCsv}>
            <Download className="size-4" aria-hidden /> Download sample CSV
          </Button>
        </div>

        <label
          className="flex min-h-44 cursor-pointer flex-col items-center justify-center rounded-[8px] border-2 border-dashed bg-slate-50 text-center"
          onDragOver={(event) => event.preventDefault()}
          onDrop={onDrop}
        >
          <Upload className="mb-3 size-8 text-muted-foreground" />
          <div className="font-semibold">Drop CSV file here or click to browse</div>
          <div className="text-sm text-muted-foreground">Columns are auto-matched; adjust the mapping before importing.</div>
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
              {CSV_TARGET_FIELDS.map((field) => (
                <label key={field.key} className="grid gap-2 text-sm font-semibold">
                  <span>
                    {field.label}
                    {"required" in field && field.required ? <span className="ml-1 text-[#ED1648]">*</span> : null}
                  </span>
                  <select
                    data-testid={`csv-map-${field.key}`}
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

        <div className="flex flex-wrap items-center gap-2">
          <Button data-testid="confirm-import" disabled={!rows.length} onClick={confirmImport}>
            Confirm Import
          </Button>
          {summary ? (
            <Button type="button" variant="outline" onClick={() => router.push("/inventory")}>
              View Inventory
            </Button>
          ) : null}
        </div>

        {summary ? (
          <div data-testid="import-summary" className="grid gap-3 rounded-[8px] border bg-background p-4">
            <div className="text-lg font-black">Import Summary</div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <SummaryStat label="Processed" value={summary.processed} />
              <SummaryStat label="Created" value={summary.created} tone="emerald" />
              <SummaryStat label="Updated" value={summary.updated} tone="blue" />
              <SummaryStat label="Skipped" value={summary.skipped.length} tone={summary.skipped.length ? "red" : "muted"} />
            </div>

            {summary.skipped.length ? (
              <div data-testid="import-skipped" className="rounded-[8px] border border-red-200 bg-red-50 p-3 text-sm">
                <div className="font-bold text-red-800">Skipped rows</div>
                <ul className="mt-1 space-y-0.5 text-red-700">
                  {summary.skipped.map((issue) => (
                    <li key={`${issue.row}-${issue.name}`}>
                      Row {issue.row} ({issue.name || "unnamed"}): {issue.reason}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {summary.needsReview.length ? (
              <div data-testid="import-review" className="rounded-[8px] border border-amber-200 bg-amber-50 p-3 text-sm">
                <div className="font-bold text-amber-900">Needs review ({summary.needsReview.length})</div>
                <ul className="mt-1 space-y-0.5 text-amber-800">
                  {summary.needsReview.slice(0, 8).map((issue) => (
                    <li key={`${issue.row}-${issue.name}`}>
                      Row {issue.row} ({issue.name}): {issue.reason}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}
      </CardContent>
    </Card>
  )
}

function SummaryStat({ label, value, tone = "muted" }: { label: string; value: number; tone?: "emerald" | "blue" | "red" | "muted" }) {
  const toneClass = {
    emerald: "text-emerald-700",
    blue: "text-blue-700",
    red: "text-red-700",
    muted: "text-foreground",
  }[tone]
  return (
    <div className="rounded-[8px] border bg-muted/30 p-3 text-center">
      <div className={`text-2xl font-black ${toneClass}`}>{value}</div>
      <div className="text-xs font-semibold text-muted-foreground">{label}</div>
    </div>
  )
}
