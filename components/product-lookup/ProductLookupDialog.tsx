"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { Check, LayoutGrid, Loader2, Package, Plus, Rows3, Search, X } from "lucide-react"
import { toast } from "sonner"

import { VirtualGrid } from "@/components/catalog/VirtualGrid"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import {
  IMAGE_BANK_COMPACT_PAGE_SIZE,
  IMAGE_BANK_PAGE_SIZE,
  categoryLabel,
  fetchImageBankFacets,
  fetchMyLibraryImageBank,
  imageBankDisplayUrl,
  productPickDisplayUrl,
  searchImageBank,
  toProductPick,
  type ImageBankFacets,
  type ImageBankRow,
  type ProductPick,
} from "@/lib/image-bank-api"
import { searchImageBankItems } from "@/lib/image-bank-search"
import { useLocalImages } from "@/lib/image-storage"
import { shouldRequestProductLibraryPage } from "@/lib/product-library-search"
import { cn } from "@/lib/utils"

export type ProductLookupMode = "single" | "multi"

interface ProductLookupDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Defaults to "single" to preserve existing call sites (flyer editor, per-row replace). */
  mode?: ProductLookupMode
  /** Single-select callback. Required in single mode; ignored in multi. */
  onPick?: (pick: ProductPick) => void
  /** Multi-select callback. Required in multi mode. */
  onPickMany?: (picks: ProductPick[]) => void
  /** Hard cap on selection count in multi mode. Default 15. */
  maxSelection?: number
  /** Product ids already in the host collection (basket). Cannot be re-selected. */
  excludeIds?: string[]
}

type CardState = "idle" | "selected" | "excluded" | "disabled"

// Renders into a parent that owns the box size (the card sets height + bg).
function ResultImageInner({ src, alt }: { src: string; alt: string }) {
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setLoaded(false)
    setFailed(false)
  }, [src])

  if (failed) {
    return (
      <div className="flex h-full w-full items-center justify-center text-muted-foreground">
        <Package className="size-8 opacity-45" aria-hidden />
      </div>
    )
  }

  return (
    <>
      {!loaded ? <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-muted to-muted/50" /> : null}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        loading="lazy"
        onLoad={() => setLoaded(true)}
        onError={() => {
          setFailed(true)
          setLoaded(true)
        }}
        className={cn("h-full w-full object-contain transition-opacity duration-300", loaded ? "opacity-100" : "opacity-0")}
      />
    </>
  )
}

interface ResultsGridProps {
  results: ImageBankRow[]
  loading: boolean
  emptyText: string
  compact?: boolean
  hasMore?: boolean
  loadingMore?: boolean
  onLoadMore?: () => void
  cardStateFor: (id: string) => CardState
  onCardClick: (row: ImageBankRow) => void
}

function ResultsGrid({
  results,
  loading,
  emptyText,
  compact = false,
  hasMore = false,
  loadingMore = false,
  onLoadMore,
  cardStateFor,
  onCardClick,
}: ResultsGridProps) {
  const gridClass = cn(
    "grid max-h-[56vh] min-h-[340px] content-start overflow-auto pr-1",
    compact
      ? "grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-7 2xl:grid-cols-8"
      : "grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6"
  )
  const imgHeight = compact ? "h-[84px]" : "h-[120px]"

  if (loading) {
    return (
      <div className={gridClass}>
        {Array.from({ length: 15 }).map((_, idx) => (
          <div key={idx} className="rounded-[8px] border p-2">
            <div className={cn("w-full animate-pulse rounded-[8px] bg-muted", imgHeight)} />
            <div className="mt-2 h-3 w-3/4 animate-pulse rounded bg-muted" />
          </div>
        ))}
      </div>
    )
  }

  if (results.length === 0) {
    return (
      <div className="grid h-48 place-items-center rounded-[8px] border bg-muted/30 text-sm text-muted-foreground">
        {emptyText}
      </div>
    )
  }

  return (
    <VirtualGrid
      items={results}
      minItemWidth={compact ? 116 : 148}
      rowHeight={compact ? 166 : 220}
      gap={compact ? 8 : 12}
      className="max-h-[56vh] min-h-[340px]"
      onEndReached={hasMore && !loadingMore ? onLoadMore : undefined}
      endReachedMargin={compact ? 360 : 480}
      endContent={
        hasMore || loadingMore ? (
          <div
            data-testid="lookup-auto-load-status"
            className="flex h-10 items-center justify-center gap-2 text-xs font-semibold text-muted-foreground"
            aria-live="polite"
          >
            {loadingMore ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Loading more products...
              </>
            ) : (
              <span className="sr-only">Scroll to load more products</span>
            )}
          </div>
        ) : null
      }
      getKey={(row) => row.id}
      renderItem={(row) => {
        const state = cardStateFor(row.id)
        const selected = state === "selected"
        const excluded = state === "excluded"
        const disabled = state === "disabled"
        return (
          <button
            key={row.id}
            type="button"
            data-testid={`lookup-card-${row.id}`}
            aria-pressed={selected}
            disabled={excluded}
            className={cn(
              "group relative rounded-[8px] border p-2 text-left transition",
              selected ? "border-[#ED1648] bg-[#ED1648]/10 ring-1 ring-[#ED1648]" : "border-border bg-card",
              !excluded && !disabled && !selected && "hover:border-primary hover:bg-primary/5",
              excluded && "cursor-not-allowed opacity-60",
              disabled && !selected && "opacity-50"
            )}
            onClick={() => onCardClick(row)}
          >
            {selected ? (
              <span className="absolute -right-1.5 -top-1.5 z-10 grid size-5 place-items-center rounded-full bg-[#ED1648] text-white shadow-sm">
                <Check className="size-3" aria-hidden />
              </span>
            ) : null}
            {excluded ? (
              <span className="absolute right-1 top-1 z-10 rounded-full bg-muted px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wide text-muted-foreground">
                In basket
              </span>
            ) : null}
            <div className={cn("relative w-full overflow-hidden rounded-[8px] bg-muted", imgHeight)}>
              <ResultImageInner src={imageBankDisplayUrl(row)} alt={row.display_name} />
            </div>
            <div className={cn("mt-1.5 line-clamp-2 font-semibold leading-snug", compact ? "min-h-[24px] text-[11px]" : "min-h-[28px] text-xs")}>
              {row.display_name}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-1">
              {row.brand ? (
                <span className="line-clamp-1 text-[10px] font-medium text-muted-foreground">{row.brand}</span>
              ) : null}
              {row.pack_size ? (
                <span className="rounded-full bg-amber-400/20 px-1.5 py-px text-[9px] font-semibold text-foreground">{row.pack_size}</span>
              ) : null}
            </div>
            {!compact && row.category ? (
              <div className="mt-0.5 line-clamp-1 text-[9px] uppercase tracking-wide text-muted-foreground">
                {categoryLabel(row.category)}
              </div>
            ) : null}
          </button>
        )
      }}
    />
  )
}

interface TabProps {
  cardStateFor: (id: string) => CardState
  onCardClick: (row: ImageBankRow) => void
}

const FILTER_SELECT_CLASS =
  "h-9 rounded-[8px] border border-input bg-background px-2 text-xs font-semibold text-foreground focus:border-[#00AEEF] focus:outline-none focus:ring-1 focus:ring-[#00AEEF]"

function SearchTab({ cardStateFor, onCardClick }: TabProps) {
  const [query, setQuery] = useState("")
  const [debouncedQuery, setDebouncedQuery] = useState("")
  const [category, setCategory] = useState("")
  const [brand, setBrand] = useState("")
  const [compact, setCompact] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [results, setResults] = useState<ImageBankRow[]>([])
  const [count, setCount] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [facets, setFacets] = useState<ImageBankFacets>({ categories: [], brands: [], total: 0 })
  const requestSeqRef = useRef(0)
  const loadingMoreRef = useRef(false)
  const resultsLengthRef = useRef(0)
  const countRef = useRef(0)

  useEffect(() => {
    const controller = new AbortController()
    fetchImageBankFacets(controller.signal)
      .then(setFacets)
      .catch(() => {
        /* filters are optional; ignore facet load failures */
      })
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const handle = setTimeout(() => setDebouncedQuery(query), 300)
    return () => clearTimeout(handle)
  }, [query])

  useEffect(() => {
    const controller = new AbortController()
    const requestId = ++requestSeqRef.current
    const pageLimit = compact ? IMAGE_BANK_COMPACT_PAGE_SIZE : IMAGE_BANK_PAGE_SIZE
    const searchParams = { query: debouncedQuery, category, brand, source: "system" }
    loadingMoreRef.current = false
    setLoadingMore(false)
    if (!shouldRequestProductLibraryPage(searchParams)) {
      resultsLengthRef.current = 0
      countRef.current = 0
      setResults([])
      setCount(0)
      setLoading(false)
      return () => controller.abort()
    }
    setLoading(true)
    setError(null)
    searchImageBank(
      {
        q: debouncedQuery,
        category,
        brand,
        source: "system",
        sort: debouncedQuery ? "branded_first" : "popular",
        offset: 0,
        limit: pageLimit,
      },
      controller.signal
    )
      .then(({ results, count }) => {
        if (requestId !== requestSeqRef.current || controller.signal.aborted) return
        resultsLengthRef.current = results.length
        countRef.current = count
        setResults(results)
        setCount(count)
      })
      .catch((err) => {
        if (err.name === "AbortError") return
        if (requestId !== requestSeqRef.current || controller.signal.aborted) return
        resultsLengthRef.current = 0
        countRef.current = 0
        setError("Could not load products. Try again.")
        setResults([])
        setCount(0)
      })
      .finally(() => {
        if (requestId === requestSeqRef.current && !controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [debouncedQuery, category, brand, compact])

  async function loadMore() {
    const currentLength = resultsLengthRef.current
    const currentCount = countRef.current
    if (loadingMoreRef.current || currentLength >= currentCount) return
    loadingMoreRef.current = true
    setLoadingMore(true)
    const requestId = requestSeqRef.current
    try {
      const pageLimit = compact ? IMAGE_BANK_COMPACT_PAGE_SIZE : IMAGE_BANK_PAGE_SIZE
      const page = await searchImageBank({
        q: debouncedQuery,
        category,
        brand,
        source: "system",
        sort: debouncedQuery ? "branded_first" : "popular",
        offset: currentLength,
        limit: pageLimit,
      })
      if (requestId !== requestSeqRef.current) return
      setResults((current) => {
        const seen = new Set(current.map((row) => row.id))
        const next = [...current, ...page.results.filter((row) => !seen.has(row.id))]
        resultsLengthRef.current = next.length
        return next
      })
      countRef.current = page.count
      setCount(page.count)
    } catch {
      if (requestId === requestSeqRef.current) setError("Could not load more products. Try again.")
    } finally {
      loadingMoreRef.current = false
      if (requestId === requestSeqRef.current) setLoadingMore(false)
    }
  }

  const status = useMemo(() => {
    if (error) return error
    if (loading) return "Searching..."
    return `Showing ${results.length} of ${count} result${count === 1 ? "" : "s"}`
  }, [count, results.length, loading, error])

  const hasFilters = Boolean(query || category || brand)

  return (
    <div className="grid gap-3">
      <div
        data-testid="lookup-product-search-shell"
        className="flex items-center gap-2 rounded-[8px] border border-[#FACC15] bg-background px-3 shadow-[0_0_0_1px_rgba(250,204,21,0.35)] transition focus-within:ring-2 focus-within:ring-[#FACC15]/45"
      >
        <Search className="size-4 text-muted-foreground" aria-hidden />
        <Input
          className="border-0 shadow-none focus-visible:ring-0"
          placeholder="Search product library: Amul milk, Tata Tea, Surf Excel..."
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          data-testid="lookup-search-input"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select
          className={FILTER_SELECT_CLASS}
          value={category}
          onChange={(event) => setCategory(event.target.value)}
          aria-label="Filter by category"
          data-testid="lookup-category-filter"
        >
          <option value="">All categories</option>
          {facets.categories.map((c) => (
            <option key={c} value={c}>
              {categoryLabel(c)}
            </option>
          ))}
        </select>
        <select
          className={FILTER_SELECT_CLASS}
          value={brand}
          onChange={(event) => setBrand(event.target.value)}
          aria-label="Filter by brand"
          data-testid="lookup-brand-filter"
        >
          <option value="">All brands</option>
          {facets.brands.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>
        {hasFilters ? (
          <button
            type="button"
            onClick={() => {
              setQuery("")
              setCategory("")
              setBrand("")
            }}
            className="h-9 rounded-[8px] px-2 text-xs font-semibold text-[#ED1648] hover:underline"
          >
            Clear
          </button>
        ) : null}
        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={() => setCompact(false)}
            aria-label="Comfortable grid"
            aria-pressed={!compact}
            className={cn("grid size-8 place-items-center rounded-[8px] border", !compact ? "border-[#00AEEF] text-[#00AEEF]" : "border-border text-muted-foreground")}
          >
            <LayoutGrid className="size-4" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => setCompact(true)}
            aria-label="Compact grid"
            aria-pressed={compact}
            className={cn("grid size-8 place-items-center rounded-[8px] border", compact ? "border-[#00AEEF] text-[#00AEEF]" : "border-border text-muted-foreground")}
          >
            <Rows3 className="size-4" aria-hidden />
          </button>
        </div>
      </div>

      <div className="text-xs font-semibold text-muted-foreground" data-testid="lookup-showing-count">{status}</div>
      <ResultsGrid
        results={results}
        loading={loading}
        compact={compact}
        hasMore={!loading && results.length < count}
        loadingMore={loadingMore}
        onLoadMore={() => void loadMore()}
        emptyText={hasFilters ? "No matching products" : "Type to search or pick a category to browse"}
        cardStateFor={cardStateFor}
        onCardClick={onCardClick}
      />
    </div>
  )
}

function LibraryTab({ cardStateFor, onCardClick }: TabProps) {
  const [loading, setLoading] = useState(true)
  const [results, setResults] = useState<ImageBankRow[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    setLoading(true)
    fetchMyLibraryImageBank(controller.signal)
      .then(({ results }) => {
        if (!active || controller.signal.aborted) return
        setResults(searchImageBankItems(results.map((row) => ({ ...row, source: "system" as const })), { brandPriority: "branded-first" }))
      })
      .catch((err) => {
        if (err.name === "AbortError" || !active || controller.signal.aborted) return
        setError("Could not load your library.")
      })
      .finally(() => {
        if (active && !controller.signal.aborted) setLoading(false)
      })
    return () => {
      active = false
      controller.abort()
    }
  }, [])

  return (
    <div className="grid gap-4">
      <div className="text-xs font-semibold text-muted-foreground">
        {error ? error : loading ? "Loading..." : `${results.length} product${results.length === 1 ? "" : "s"} previously used`}
      </div>
      <ResultsGrid
        results={results}
        loading={loading}
        emptyText="Products you use in baskets show up here."
        cardStateFor={cardStateFor}
        onCardClick={onCardClick}
      />
    </div>
  )
}

function UploadsTab({ cardStateFor, onCardClick }: TabProps) {
  const uploads = useLocalImages()
  const rows = useMemo<ImageBankRow[]>(
    () =>
      uploads.map((image) => ({
        id: image.id,
        canonical_name: image.display_name,
        display_name: image.display_name,
        brand: image.brand ?? null,
        category: image.category ?? image.fmcg_category ?? null,
        image_url: image.image_url,
        variants: null,
      })),
    [uploads]
  )
  const sortedRows = useMemo(
    () => searchImageBankItems(rows.map((row) => ({ ...row, source: "upload" as const })), { source: "upload", brandPriority: "branded-first" }),
    [rows]
  )

  return (
    <div className="grid gap-4">
      <div className="text-xs font-semibold text-muted-foreground">
        {rows.length} uploaded image{rows.length === 1 ? "" : "s"}
      </div>
      <ResultsGrid
        results={sortedRows}
        loading={false}
        emptyText="No uploads yet. Add photos from the Library page or paste them there with Ctrl+V."
        cardStateFor={cardStateFor}
        onCardClick={onCardClick}
      />
    </div>
  )
}

function ProductRequestButton() {
  const subject = encodeURIComponent("Shelfsnap product request")
  const body = encodeURIComponent("Hi team,\n\nPlease add the following product to the catalog:\n\n- Product name:\n- Brand:\n- Image link (if any):\n\nThanks!")
  return (
    <a
      href={`mailto:support@shelfsnap.app?subject=${subject}&body=${body}`}
      className="inline-flex h-9 items-center justify-center rounded-[8px] border border-dashed border-primary/40 bg-primary/5 px-3 text-xs font-semibold text-primary hover:bg-primary/10"
    >
      Can&apos;t find it? Send a product request
    </a>
  )
}

interface SelectedSidebarProps {
  picks: ProductPick[]
  max: number
  onRemove: (id: string) => void
}

function SelectedSidebar({ picks, max, onRemove }: SelectedSidebarProps) {
  const count = picks.length
  const full = count >= max
  return (
    <aside
      data-testid="lookup-selected-sidebar"
      className="flex h-full min-h-[300px] flex-col rounded-[8px] border bg-muted/30 p-3"
    >
      <div className="mb-2 flex items-center justify-between">
        <div className="text-sm font-bold">Selected Products</div>
        <div
          data-testid="lookup-selected-count"
          className={cn("text-xs font-semibold", full ? "text-[#ED1648]" : "text-muted-foreground")}
        >
          {count} / {max} selected{full ? " — Basket full" : ""}
        </div>
      </div>
      {count === 0 ? (
        <div className="grid flex-1 place-items-center text-center text-xs text-muted-foreground">
          <p>
            No products selected yet.
            <br />
            Click products to add them to this basket.
          </p>
        </div>
      ) : (
        <div className="flex-1 space-y-2 overflow-auto pr-1">
          {picks.map((pick) => (
            <div
              key={pick.id}
              data-testid={`lookup-selected-row-${pick.id}`}
              className="flex items-center gap-2 rounded-[8px] border bg-background p-2"
            >
              <div className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-[6px] bg-muted">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={productPickDisplayUrl(pick)} alt={pick.display_name} className="h-full w-full object-contain" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="line-clamp-1 text-xs font-semibold">{pick.display_name}</div>
              </div>
              <button
                type="button"
                aria-label={`Remove ${pick.display_name}`}
                data-testid={`lookup-selected-remove-${pick.id}`}
                onClick={() => onRemove(pick.id)}
                className="grid size-6 place-items-center rounded-full text-muted-foreground hover:bg-destructive hover:text-destructive-foreground"
              >
                <X className="size-3.5" aria-hidden />
              </button>
            </div>
          ))}
        </div>
      )}
    </aside>
  )
}

export function ProductLookupDialog({
  open,
  onOpenChange,
  mode = "single",
  onPick,
  onPickMany,
  maxSelection = 15,
  excludeIds,
}: ProductLookupDialogProps) {
  const [tab, setTab] = useState<"search" | "library" | "uploads">("search")
  // Items + insertion order kept in ONE state object so each toggle is a single
  // pure updater — StrictMode double-invocation safe (no side effects inside).
  const [selection, setSelection] = useState<{ items: Record<string, ProductPick>; order: string[] }>({ items: {}, order: [] })

  const excludedSet = useMemo(() => new Set(excludeIds ?? []), [excludeIds])

  // Reset selection whenever the dialog is opened anew.
  useEffect(() => {
    if (open) setSelection({ items: {}, order: [] })
  }, [open])

  const selectedList = useMemo(
    () => selection.order.map((id) => selection.items[id]).filter((pick): pick is ProductPick => Boolean(pick)),
    [selection]
  )
  const selectedCount = selectedList.length
  const atMax = selectedCount >= maxSelection

  function cardStateFor(id: string): CardState {
    if (excludedSet.has(id)) return "excluded"
    if (selection.items[id]) return "selected"
    if (mode === "multi" && atMax) return "disabled"
    return "idle"
  }

  function handleCardClick(row: ImageBankRow) {
    if (excludedSet.has(row.id)) return
    const pick = toProductPick(row)
    if (mode === "single") {
      onPick?.(pick)
      onOpenChange(false)
      return
    }
    // multi mode: decide outside the updater (toast is a side effect),
    // keep the updater pure and idempotent.
    if (!selection.items[row.id] && selection.order.length >= maxSelection) {
      toast.error(`Basket can contain maximum ${maxSelection} products. Remove one product to add another.`)
      return
    }
    setSelection((current) => {
      if (current.items[row.id]) {
        const items = { ...current.items }
        delete items[row.id]
        return { items, order: current.order.filter((id) => id !== row.id) }
      }
      if (current.order.length >= maxSelection) return current
      return { items: { ...current.items, [row.id]: pick }, order: [...current.order, row.id] }
    })
  }

  function removeSelected(id: string) {
    setSelection((current) => {
      if (!current.items[id]) return current
      const items = { ...current.items }
      delete items[id]
      return { items, order: current.order.filter((entry) => entry !== id) }
    })
  }

  function commitMulti() {
    if (selectedCount === 0) return
    onPickMany?.(selectedList)
    onOpenChange(false)
  }

  const multi = mode === "multi"

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        overlayClassName="!z-[120] bg-black/70 supports-backdrop-filter:backdrop-blur-md"
        className="!z-[121] max-h-[90vh] w-[min(1180px,96vw)] max-w-none overflow-y-auto sm:max-w-none"
      >
        <DialogHeader>
          <DialogTitle>{multi ? "Add Products to Basket" : "Product Lookup"}</DialogTitle>
        </DialogHeader>
        <div className="flex gap-2 rounded-[8px] bg-muted p-1">
          {[
            ["search", "Search System Bank"],
            ["uploads", "My Uploads"],
            ["library", "Previously Used"],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={cn(
                "flex-1 rounded-[8px] px-3 py-2 text-sm font-semibold",
                tab === value ? "bg-background shadow-sm" : "text-muted-foreground"
              )}
              onClick={() => setTab(value as "search" | "library" | "uploads")}
            >
              {label}
            </button>
          ))}
        </div>

        <div className={cn("grid gap-4", multi && "md:grid-cols-[1fr_280px]")}>
          <div>
            {tab === "search" ? (
              <SearchTab cardStateFor={cardStateFor} onCardClick={handleCardClick} />
            ) : tab === "uploads" ? (
              <UploadsTab cardStateFor={cardStateFor} onCardClick={handleCardClick} />
            ) : (
              <LibraryTab cardStateFor={cardStateFor} onCardClick={handleCardClick} />
            )}
          </div>
          {multi ? (
            <SelectedSidebar picks={selectedList} max={maxSelection} onRemove={removeSelected} />
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
          <ProductRequestButton />
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            {multi ? (
              <Button
                type="button"
                onClick={commitMulti}
                disabled={selectedCount === 0}
                data-testid="lookup-add-selected"
              >
                <Plus className="size-4" aria-hidden />
                {selectedCount === 0
                  ? "Add Selected Products"
                  : `Add ${selectedCount} ${selectedCount === 1 ? "Product" : "Products"}`}
              </Button>
            ) : null}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
