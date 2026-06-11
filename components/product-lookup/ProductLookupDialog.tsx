"use client"

import { useEffect, useMemo, useState } from "react"
import { Package, Search } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import {
  IMAGE_BANK_PAGE_SIZE,
  fetchMyLibraryImageBank,
  searchImageBank,
  toProductPick,
  type ImageBankRow,
  type ProductPick,
} from "@/lib/image-bank-api"
import { useLocalImages } from "@/lib/image-storage"
import { cn } from "@/lib/utils"

interface ProductLookupDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onPick: (pick: ProductPick) => void
}

function ResultImage({ src, alt }: { src: string; alt: string }) {
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setLoaded(false)
    setFailed(false)
  }, [src])

  if (failed) {
    return (
      <div className="flex aspect-square w-full items-center justify-center rounded-[8px] bg-muted text-muted-foreground">
        <Package className="size-8 opacity-45" aria-hidden />
      </div>
    )
  }

  return (
    <div className="relative aspect-square w-full overflow-hidden rounded-[8px] bg-muted">
      {!loaded ? <div className="absolute inset-0 animate-pulse rounded-[8px] bg-gradient-to-br from-muted to-muted/50" /> : null}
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
        className={cn("h-full w-full rounded-[8px] object-contain transition-opacity duration-300", loaded ? "opacity-100" : "opacity-0")}
      />
    </div>
  )
}

function ResultsGrid({
  results,
  loading,
  emptyText,
  onPick,
}: {
  results: ImageBankRow[]
  loading: boolean
  emptyText: string
  onPick: (pick: ProductPick) => void
}) {
  if (loading) {
    return (
      <div className="grid max-h-[50vh] grid-cols-2 gap-3 overflow-auto sm:grid-cols-3 md:grid-cols-4">
        {Array.from({ length: 12 }).map((_, idx) => (
          <div key={idx} className="rounded-[8px] border p-2">
            <div className="aspect-square w-full animate-pulse rounded-[8px] bg-muted" />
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
    <div className="grid max-h-[50vh] grid-cols-2 gap-3 overflow-auto sm:grid-cols-3 md:grid-cols-4">
      {results.map((row) => (
        <button
          key={row.id}
          type="button"
          className="rounded-[8px] border p-2 text-left transition hover:border-primary hover:bg-primary/5"
          onClick={() => onPick(toProductPick(row))}
        >
          <ResultImage src={row.image_url} alt={row.display_name} />
          <div className="mt-2 line-clamp-1 text-xs font-semibold">{row.display_name}</div>
          {row.brand ? (
            <div className="line-clamp-1 text-[10px] text-muted-foreground">{row.brand}</div>
          ) : null}
        </button>
      ))}
    </div>
  )
}

function SearchTab({ onPick }: { onPick: (pick: ProductPick) => void }) {
  const [query, setQuery] = useState("")
  const [debouncedQuery, setDebouncedQuery] = useState("")
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [results, setResults] = useState<ImageBankRow[]>([])
  const [count, setCount] = useState(0)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const handle = setTimeout(() => setDebouncedQuery(query), 300)
    return () => clearTimeout(handle)
  }, [query])

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(null)
    searchImageBank({ q: debouncedQuery, offset: 0, limit: IMAGE_BANK_PAGE_SIZE }, controller.signal)
      .then(({ results, count }) => {
        setResults(results)
        setCount(count)
      })
      .catch((err) => {
        if (err.name === "AbortError") return
        setError("Could not load products. Try again.")
        setResults([])
        setCount(0)
      })
      .finally(() => setLoading(false))
    return () => controller.abort()
  }, [debouncedQuery])

  async function loadMore() {
    setLoadingMore(true)
    try {
      const page = await searchImageBank({ q: debouncedQuery, offset: results.length, limit: IMAGE_BANK_PAGE_SIZE })
      setResults((current) => {
        const seen = new Set(current.map((row) => row.id))
        return [...current, ...page.results.filter((row) => !seen.has(row.id))]
      })
      setCount(page.count)
    } catch {
      setError("Could not load more products. Try again.")
    } finally {
      setLoadingMore(false)
    }
  }

  const status = useMemo(() => {
    if (error) return error
    if (loading) return "Searching..."
    return `Showing ${results.length} of ${count} result${count === 1 ? "" : "s"}`
  }, [count, results.length, loading, error])

  return (
    <div className="grid gap-4">
      <div className="flex items-center gap-2 rounded-[8px] border bg-background px-3">
        <Search className="size-4 text-muted-foreground" aria-hidden />
        <Input
          className="border-0 shadow-none focus-visible:ring-0"
          placeholder="Search by product or brand..."
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>
      <div className="text-xs font-semibold text-muted-foreground" data-testid="lookup-showing-count">{status}</div>
      <ResultsGrid
        results={results}
        loading={loading}
        emptyText={debouncedQuery ? "No matching products" : "Type to search the product catalog"}
        onPick={onPick}
      />
      {!loading && results.length < count ? (
        <div className="flex justify-center">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={loadingMore}
            onClick={() => void loadMore()}
            data-testid="lookup-load-more"
          >
            {loadingMore ? "Loading..." : `Load More (${count - results.length} remaining)`}
          </Button>
        </div>
      ) : null}
    </div>
  )
}

function LibraryTab({ onPick }: { onPick: (pick: ProductPick) => void }) {
  const [loading, setLoading] = useState(true)
  const [results, setResults] = useState<ImageBankRow[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setLoading(true)
    fetchMyLibraryImageBank()
      .then(({ results }) => setResults(results))
      .catch(() => setError("Could not load your library."))
      .finally(() => setLoading(false))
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
        onPick={onPick}
      />
    </div>
  )
}

function UploadsTab({ onPick }: { onPick: (pick: ProductPick) => void }) {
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

  return (
    <div className="grid gap-4">
      <div className="text-xs font-semibold text-muted-foreground">
        {rows.length} uploaded image{rows.length === 1 ? "" : "s"}
      </div>
      <ResultsGrid
        results={rows}
        loading={false}
        emptyText="No uploads yet. Add photos from the Library page or paste them there with Ctrl+V."
        onPick={onPick}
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

export function ProductLookupDialog({ open, onOpenChange, onPick }: ProductLookupDialogProps) {
  const [tab, setTab] = useState<"search" | "library" | "uploads">("search")

  function pick(p: ProductPick) {
    onPick(p)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Product Lookup</DialogTitle>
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
        {tab === "search" ? <SearchTab onPick={pick} /> : tab === "uploads" ? <UploadsTab onPick={pick} /> : <LibraryTab onPick={pick} />}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
          <ProductRequestButton />
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
