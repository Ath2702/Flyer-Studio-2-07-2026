"use client"

import { useEffect, useRef, useState } from "react"
import { Loader2, Package } from "lucide-react"

import { Input } from "@/components/ui/input"
import { searchImageBank, toProductPick, type ImageBankRow, type ProductPick } from "@/lib/image-bank-api"
import { getLocalImages, type LocalImage } from "@/lib/image-storage"
import { cn } from "@/lib/utils"

interface AutocompleteRow {
  id: string
  source: "bank" | "library"
  display_name: string
  brand: string | null
  image_url: string
  thumb_url?: string | null
  bank?: ImageBankRow
  library?: LocalImage
}

function matchesAllTokens(haystack: string, tokens: string[]): boolean {
  if (tokens.length === 0) return false
  const lower = haystack.toLowerCase()
  return tokens.every((token) => lower.includes(token))
}

function searchLocalLibrary(query: string): AutocompleteRow[] {
  const tokens = query
    .toLowerCase()
    .split(/[^a-z0-9]+/i)
    .filter((token) => token.length > 0)
  if (tokens.length === 0) return []
  const images = getLocalImages()
  return images
    .filter((image) => {
      const haystack = [image.display_name, image.brand ?? "", image.category ?? ""].join(" ")
      return matchesAllTokens(haystack, tokens)
    })
    .slice(0, 4)
    .map((image) => ({
      id: image.id,
      source: "library" as const,
      display_name: image.display_name,
      brand: image.brand ?? null,
      image_url: image.image_url,
      library: image,
    }))
}

const PACK_SIZE_REGEX = /(\d+(?:\.\d+)?\s?(?:kg|g|ml|l|ltr|litre|pcs|pc|pack|packs|n|piece|pieces))\b/i

function extractUnit(displayName: string): string {
  const match = displayName.match(PACK_SIZE_REGEX)
  return match ? match[0].trim() : ""
}

export interface ProductNameAutocompleteFill {
  display_name: string
  image_url: string
  thumb_url?: string | null
  price: number | null
  mrp: number | null
  unit: string
  image_bank_id: string
}

interface ProductNameAutocompleteProps {
  value: string
  onChange: (value: string) => void
  onPick: (pick: ProductNameAutocompleteFill) => void
  placeholder?: string
  maxLength?: number
}

export function ProductNameAutocomplete({
  value,
  onChange,
  onPick,
  placeholder = "Product name",
  maxLength = 100,
}: ProductNameAutocompleteProps) {
  const [results, setResults] = useState<AutocompleteRow[]>([])
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [highlight, setHighlight] = useState(0)
  const [debouncedQuery, setDebouncedQuery] = useState("")
  const containerRef = useRef<HTMLDivElement>(null)
  const suppressNextSearchRef = useRef(false)
  const requestSeqRef = useRef(0)

  useEffect(() => {
    if (suppressNextSearchRef.current) {
      suppressNextSearchRef.current = false
      setDebouncedQuery("")
      return
    }
    const handle = setTimeout(() => setDebouncedQuery(value.trim()), 300)
    return () => clearTimeout(handle)
  }, [value])

  useEffect(() => {
    if (debouncedQuery.length < 2) {
      requestSeqRef.current += 1
      setResults([])
      setLoading(false)
      return
    }
    const controller = new AbortController()
    const requestId = ++requestSeqRef.current
    setLoading(true)
    const libraryRows = searchLocalLibrary(debouncedQuery)
    searchImageBank(debouncedQuery, controller.signal)
      .then(({ results }) => {
        if (requestId !== requestSeqRef.current || controller.signal.aborted) return
        const bankRows: AutocompleteRow[] = results.slice(0, 9 - libraryRows.length).map((row) => ({
          id: row.id,
          source: "bank",
          display_name: row.display_name,
          brand: row.brand,
          image_url: row.image_url,
          thumb_url: row.thumb_url ?? null,
          bank: row,
        }))
        // Library matches surface first so user's own uploads outrank catalog noise.
        setResults([...libraryRows, ...bankRows])
        setHighlight(0)
      })
      .catch((err) => {
        if (err.name === "AbortError") return
        if (requestId !== requestSeqRef.current || controller.signal.aborted) return
        setResults(libraryRows)
      })
      .finally(() => {
        if (requestId === requestSeqRef.current && !controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [debouncedQuery])

  useEffect(() => {
    function handleClick(event: MouseEvent) {
      if (!containerRef.current) return
      if (!containerRef.current.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener("mousedown", handleClick)
    return () => document.removeEventListener("mousedown", handleClick)
  }, [])

  function selectRow(row: AutocompleteRow) {
    let fill: ProductNameAutocompleteFill
    if (row.source === "bank" && row.bank) {
      const pick: ProductPick = toProductPick(row.bank)
      fill = {
        display_name: pick.display_name,
        image_url: pick.image_url,
        thumb_url: pick.thumb_url ?? null,
        price: pick.price,
        mrp: pick.mrp,
        unit: extractUnit(pick.display_name),
        image_bank_id: pick.id,
      }
    } else {
      fill = {
        display_name: row.display_name,
        image_url: row.image_url,
        price: null,
        mrp: null,
        unit: extractUnit(row.display_name),
        image_bank_id: "",
      }
    }
    suppressNextSearchRef.current = true
    setOpen(false)
    setResults([])
    onPick(fill)
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (!open || results.length === 0) return
    if (event.key === "ArrowDown") {
      event.preventDefault()
      setHighlight((h) => (h + 1) % results.length)
    } else if (event.key === "ArrowUp") {
      event.preventDefault()
      setHighlight((h) => (h - 1 + results.length) % results.length)
    } else if (event.key === "Enter") {
      event.preventDefault()
      const row = results[highlight]
      if (row) selectRow(row)
    } else if (event.key === "Escape") {
      setOpen(false)
    }
  }

  const showDropdown = open && (loading || results.length > 0 || debouncedQuery.length >= 2)

  return (
    <div ref={containerRef} className="relative">
      <div
        data-testid="basket-product-search-shell"
        className="rounded-[8px] border border-[#FACC15] bg-background shadow-[0_0_0_1px_rgba(250,204,21,0.35)] transition focus-within:ring-2 focus-within:ring-[#FACC15]/45"
      >
        <Input
          value={value}
          onChange={(event) => {
            onChange(event.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          maxLength={maxLength}
          autoComplete="off"
          className="h-8 border-0 bg-transparent text-xs shadow-none focus-visible:border-transparent focus-visible:ring-0"
        />
      </div>
      {showDropdown ? (
        <div className="absolute left-0 right-0 bottom-full z-30 mb-1 max-h-[360px] overflow-auto rounded-[8px] border bg-popover shadow-lg">
          {loading && results.length === 0 ? (
            <div className="flex items-center gap-2 px-2 py-1.5 text-[11px] text-muted-foreground">
              <Loader2 className="size-3 animate-spin" aria-hidden /> Searching catalog...
            </div>
          ) : results.length === 0 ? (
            <div className="px-2 py-1.5 text-[11px] text-muted-foreground">
              No matches. Keep typing to use this as a custom name.
            </div>
          ) : (
            results.map((row, index) => (
              <button
                key={row.id}
                type="button"
                onMouseDown={(event) => {
                  event.preventDefault()
                  selectRow(row)
                }}
                onMouseEnter={() => setHighlight(index)}
                className={cn(
                  "flex w-full items-center gap-2 px-2 py-1 text-left",
                  index === highlight ? "bg-primary/10" : "hover:bg-muted"
                )}
              >
                <div className="grid size-7 shrink-0 place-items-center overflow-hidden rounded-[6px] bg-muted">
                  {row.image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={row.thumb_url || row.image_url} alt="" loading="lazy" decoding="async" className="h-full w-full object-contain" />
                  ) : (
                    <Package className="size-3.5 text-muted-foreground" aria-hidden />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1">
                    <div className="truncate text-[11px] font-semibold leading-tight">{row.display_name}</div>
                    {row.source === "library" ? (
                      <span className="shrink-0 rounded-full bg-emerald-100 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wide text-emerald-700">
                        My Library
                      </span>
                    ) : null}
                  </div>
                  {row.brand ? <div className="truncate text-[10px] leading-tight text-muted-foreground">{row.brand}</div> : null}
                </div>
              </button>
            ))
          )}
        </div>
      ) : null}
    </div>
  )
}
