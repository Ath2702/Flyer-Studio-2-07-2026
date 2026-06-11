"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Image as ImageIcon, Search, Trash2, Upload, X } from "lucide-react"
import { toast } from "sonner"

import { AddToBasketMenu } from "@/components/library/AddToBasketMenu"
import { SafeProductImage } from "@/components/common/SafeProductImage"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  IMAGE_BANK_PAGE_SIZE,
  categoryLabel,
  fetchImageBankFacets,
  searchImageBank,
  type ImageBankRow,
} from "@/lib/image-bank-api"
import {
  FMCG_CATEGORIES,
  deleteLocalImage,
  saveLocalImage,
  updateLocalImage,
  useLocalImages,
  type FmcgCategory,
  type LocalImage,
  type LocalImageSource,
} from "@/lib/image-storage"
import { cn } from "@/lib/utils"

const ALL = "__all__"
const PAGE_SIZE = IMAGE_BANK_PAGE_SIZE

type LibraryTab = "all" | "system" | "uploads" | "needs_details"
type ViewMode = "grid" | "category" | "brand" | "product"

const TABS: Array<{ id: LibraryTab; label: string }> = [
  { id: "all", label: "All Images" },
  { id: "system", label: "System Bank" },
  { id: "uploads", label: "My Uploads" },
  { id: "needs_details", label: "Needs Details" },
]

interface LibraryItem {
  id: string
  name: string
  image_url: string
  category: string | null
  brand: string | null
  source: "system" | "upload"
  created_at: string | null
  local?: LocalImage
}

function bankRowToItem(row: ImageBankRow): LibraryItem {
  return {
    id: `bank-${row.id}`,
    name: row.display_name,
    image_url: row.image_url,
    category: row.category,
    brand: row.brand,
    source: "system",
    created_at: null,
  }
}

function localToItem(image: LocalImage): LibraryItem {
  return {
    id: `local-${image.id}`,
    name: image.display_name,
    image_url: image.image_url,
    category: image.category ?? image.fmcg_category ?? null,
    brand: image.brand ?? null,
    source: "upload",
    created_at: image.created_at,
    local: image,
  }
}

function needsDetails(image: LocalImage) {
  return !image.category?.trim() && !image.fmcg_category
}

export default function LibraryPage() {
  const uploads = useLocalImages()
  const inputRef = useRef<HTMLInputElement>(null)
  const [tab, setTab] = useState<LibraryTab>("all")
  const [view, setView] = useState<ViewMode>("category")
  const [search, setSearch] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [categoryFilter, setCategoryFilter] = useState<string>(ALL)
  const [brandFilter, setBrandFilter] = useState<string>(ALL)
  const [bankRows, setBankRows] = useState<ImageBankRow[]>([])
  const [bankCount, setBankCount] = useState(0)
  const [bankTotal, setBankTotal] = useState(0)
  const [bankCategories, setBankCategories] = useState<string[]>([])
  const [bankBrands, setBankBrands] = useState<string[]>([])
  const [bankLoading, setBankLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [bankError, setBankError] = useState<string | null>(null)

  const handleFiles = useCallback(async (files: FileList | null, source: LocalImageSource = "library-upload") => {
    if (!files) return
    let count = 0
    for (const file of Array.from(files)) {
      if (!file.type.startsWith("image/")) continue
      await saveLocalImage(file, source)
      count++
    }
    if (count) {
      toast.success(`Added ${count} image${count > 1 ? "s" : ""}. Add category & brand so they are easy to find.`)
      setTab("uploads")
    }
  }, [])

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      if (event.clipboardData?.files.length) {
        void handleFiles(event.clipboardData.files, "pasted")
      }
    }
    document.addEventListener("paste", onPaste)
    return () => document.removeEventListener("paste", onPaste)
  }, [handleFiles])

  useEffect(() => {
    const handle = setTimeout(() => setDebouncedSearch(search), 300)
    return () => clearTimeout(handle)
  }, [search])

  // Filter dropdowns come from the whole image_bank table, never from the
  // currently loaded page.
  useEffect(() => {
    const controller = new AbortController()
    fetchImageBankFacets(controller.signal)
      .then((facets) => {
        setBankCategories(facets.categories)
        setBankBrands(facets.brands)
        setBankTotal(facets.total)
      })
      .catch((err: Error) => {
        if (err.name !== "AbortError") setBankError("Could not load the system image bank.")
      })
    return () => controller.abort()
  }, [])

  // First page for the current search/filters. Search and filters are applied
  // by Supabase across the full table — never by filtering loaded rows.
  useEffect(() => {
    const controller = new AbortController()
    setBankLoading(true)
    setBankError(null)
    searchImageBank(
      {
        q: debouncedSearch,
        category: categoryFilter === ALL ? "" : categoryFilter,
        brand: brandFilter === ALL ? "" : brandFilter,
        offset: 0,
        limit: PAGE_SIZE,
      },
      controller.signal
    )
      .then(({ results, count }) => {
        setBankRows(results)
        setBankCount(count)
      })
      .catch((err: Error) => {
        if (err.name === "AbortError") return
        setBankError("Could not load the system image bank.")
        setBankRows([])
        setBankCount(0)
      })
      .finally(() => setBankLoading(false))
    return () => controller.abort()
  }, [debouncedSearch, categoryFilter, brandFilter])

  async function loadMore() {
    setLoadingMore(true)
    try {
      const { results, count } = await searchImageBank({
        q: debouncedSearch,
        category: categoryFilter === ALL ? "" : categoryFilter,
        brand: brandFilter === ALL ? "" : brandFilter,
        offset: bankRows.length,
        limit: PAGE_SIZE,
      })
      setBankRows((current) => {
        const seen = new Set(current.map((row) => row.id))
        return [...current, ...results.filter((row) => !seen.has(row.id))]
      })
      setBankCount(count)
    } catch {
      toast.error("Could not load more images. Try again.")
    } finally {
      setLoadingMore(false)
    }
  }

  const uploadItems = useMemo(() => uploads.map(localToItem), [uploads])
  const bankItems = useMemo(() => bankRows.map(bankRowToItem), [bankRows])

  const { categoryOptions, brandOptions } = useMemo(() => {
    const cats = new Set<string>(bankCategories)
    const brands = new Set<string>(bankBrands)
    for (const item of uploadItems) {
      if (item.category?.trim()) cats.add(item.category.trim())
      if (item.brand?.trim()) brands.add(item.brand.trim())
    }
    return {
      categoryOptions: Array.from(cats).sort((a, b) => categoryLabel(a).localeCompare(categoryLabel(b))),
      brandOptions: Array.from(brands).sort((a, b) => a.localeCompare(b)),
    }
  }, [bankCategories, bankBrands, uploadItems])

  // Bank rows are already server-filtered; only the localStorage uploads need
  // client-side filtering.
  const filteredUploads = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase()
    return uploadItems.filter((item) => {
      if (tab === "system") return false
      if (tab === "needs_details" && !(item.local && needsDetails(item.local))) return false
      if (categoryFilter !== ALL && (item.category ?? "").toLowerCase() !== categoryFilter.toLowerCase()) return false
      if (brandFilter !== ALL && (item.brand ?? "").toLowerCase() !== brandFilter.toLowerCase()) return false
      if (q) {
        const haystack = [item.name, item.brand ?? "", item.category ?? ""].join(" ").toLowerCase()
        if (!haystack.includes(q)) return false
      }
      return true
    }).sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""))
  }, [uploadItems, tab, categoryFilter, brandFilter, debouncedSearch])

  const visibleItems = useMemo(() => {
    if (tab === "uploads" || tab === "needs_details") return filteredUploads
    if (tab === "system") return bankItems
    return [...filteredUploads, ...bankItems]
  }, [tab, filteredUploads, bankItems])

  const groups = useMemo(() => {
    if (view === "grid") return null
    const keyFor = (item: LibraryItem) => {
      if (view === "category") return categoryLabel(item.category)
      if (view === "brand") return item.brand?.trim() || "Other"
      return /^[a-z]/i.test(item.name) ? item.name[0].toUpperCase() : "#"
    }
    const map = new Map<string, LibraryItem[]>()
    for (const item of visibleItems) {
      const key = keyFor(item)
      const list = map.get(key)
      if (list) list.push(item)
      else map.set(key, [item])
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([label, items]) => ({
        label,
        items,
        // Category view gets brand sub-headers like the reference layout.
        brandGroups:
          view === "category"
            ? Array.from(
                items.reduce((acc, item) => {
                  const brand = item.brand?.trim() || "Other"
                  const list = acc.get(brand)
                  if (list) list.push(item)
                  else acc.set(brand, [item])
                  return acc
                }, new Map<string, LibraryItem[]>())
              )
                .sort(([a], [b]) => a.localeCompare(b))
                .map(([brand, brandItems]) => ({ brand, items: brandItems }))
            : null,
      }))
  }, [view, visibleItems])

  const uploadsNeedingDetails = useMemo(() => uploads.filter(needsDetails).length, [uploads])
  const activeFilters = (categoryFilter !== ALL ? 1 : 0) + (brandFilter !== ALL ? 1 : 0)
  const bankFiltered = Boolean(debouncedSearch.trim()) || activeFilters > 0
  const showBankSection = tab === "all" || tab === "system"
  const canLoadMore = showBankSection && bankRows.length < bankCount

  function clearFilters() {
    setSearch("")
    setCategoryFilter(ALL)
    setBrandFilter(ALL)
  }

  function tabCount(id: LibraryTab) {
    if (id === "all") return uploads.length + (bankFiltered ? bankCount : bankTotal || bankCount)
    if (id === "system") return bankFiltered ? bankCount : bankTotal || bankCount
    if (id === "uploads") return uploads.length
    return uploadsNeedingDetails
  }

  const showUploadsEmptyState = tab === "uploads" && uploads.length === 0
  const showOrganizedState = tab === "needs_details" && uploadsNeedingDetails === 0
  const showAllEmptyState = visibleItems.length === 0 && !showUploadsEmptyState && !showOrganizedState && !bankLoading

  function renderItem(item: LibraryItem) {
    return item.local ? <UploadCard key={item.id} image={item.local} /> : <SystemCard key={item.id} item={item} />
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black">Your Image Library</h1>
          <p className="text-muted-foreground">Find, upload, and organize product images for your flyers.</p>
        </div>
        <Button onClick={() => inputRef.current?.click()}>
          <Upload className="mr-2 h-4 w-4" aria-hidden /> Upload Product Image
        </Button>
        <input
          ref={inputRef}
          data-testid="library-upload-button"
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(event) => {
            void handleFiles(event.target.files)
            event.target.value = ""
          }}
        />
      </div>

      <div className="grid gap-3 rounded-[8px] border bg-muted/30 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex min-w-[220px] flex-1 items-center gap-2 rounded-[8px] border bg-background px-2">
            <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <Input
              placeholder="Search product, brand, category..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="h-9 border-0 px-0 shadow-none focus-visible:ring-0"
            />
          </div>
          <select
            value={brandFilter}
            onChange={(event) => setBrandFilter(event.target.value)}
            className="h-9 max-w-[180px] rounded-[8px] border bg-background px-2 text-sm"
            aria-label="Filter by brand"
          >
            <option value={ALL}>All brands</option>
            {brandOptions.map((brand) => (
              <option key={brand} value={brand}>{brand}</option>
            ))}
          </select>
          <select
            value={view}
            onChange={(event) => setView(event.target.value as ViewMode)}
            className="h-9 rounded-[8px] border bg-background px-2 text-sm"
            aria-label="View by"
            data-testid="library-view-by"
          >
            <option value="grid">View: Grid</option>
            <option value="category">View: Category</option>
            <option value="brand">View: Brand</option>
            <option value="product">View: Product</option>
          </select>
          {activeFilters > 0 || search ? (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 rounded-full bg-background px-2 py-1 text-xs font-semibold text-muted-foreground hover:text-foreground"
            >
              <X className="size-3" /> Clear
            </button>
          ) : null}
        </div>

        {categoryOptions.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCategoryFilter(ALL)}
              className={cn(
                "rounded-full border px-2.5 py-1 text-xs font-semibold transition",
                categoryFilter === ALL ? "border-[#ED1648] bg-[#ED1648] text-white" : "bg-background text-muted-foreground hover:text-foreground"
              )}
            >
              All
            </button>
            {categoryOptions.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(categoryFilter === cat ? ALL : cat)}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-xs font-semibold transition",
                  categoryFilter === cat ? "border-[#ED1648] bg-[#ED1648] text-white" : "bg-background text-muted-foreground hover:text-foreground"
                )}
              >
                {categoryLabel(cat)}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-1 border-b">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={cn(
              "-mb-px inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-semibold transition",
              tab === item.id
                ? "border-[#ED1648] text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            {item.label}
            <span className="rounded-full bg-muted px-1.5 text-[10px] font-bold text-muted-foreground">
              {tabCount(item.id)}
            </span>
          </button>
        ))}
      </div>

      {tab === "uploads" || tab === "all" ? (
        <Card
          className="cursor-pointer border-2 border-dashed p-4 text-center transition hover:border-primary hover:bg-primary/5"
          onClick={() => inputRef.current?.click()}
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault()
            void handleFiles(event.dataTransfer.files)
          }}
        >
          <Upload className="mx-auto mb-1 h-6 w-6 text-muted-foreground" aria-hidden />
          <p className="text-sm font-semibold">Drop product photos here — or paste with Ctrl+V</p>
          <p className="mt-0.5 text-xs text-muted-foreground">PNG / JPG up to 5MB each</p>
        </Card>
      ) : null}

      {bankError && showBankSection ? (
        <p className="rounded-[8px] border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">{bankError}</p>
      ) : null}

      {showBankSection && !bankLoading ? (
        <p className="text-sm font-semibold text-muted-foreground" data-testid="library-showing-count">
          Showing {bankRows.length} of {bankCount} image{bankCount === 1 ? "" : "s"}
          {bankFiltered && bankTotal ? ` (${bankTotal} in the full bank)` : ""}
          {filteredUploads.length && tab === "all" ? ` + ${filteredUploads.length} of your uploads` : ""}
        </p>
      ) : null}

      {showOrganizedState ? (
        <div className="py-12 text-center text-muted-foreground">
          <ImageIcon className="mx-auto mb-3 h-16 w-16 opacity-40" aria-hidden />
          <p className="font-medium">All images are organized.</p>
          <p className="text-sm">New uploads missing a category will appear here.</p>
        </div>
      ) : showUploadsEmptyState ? (
        <div className="py-12 text-center text-muted-foreground">
          <ImageIcon className="mx-auto mb-3 h-16 w-16 opacity-40" aria-hidden />
          <p className="font-medium">No uploaded images yet</p>
          <p className="text-sm">Upload your store product photos.</p>
        </div>
      ) : bankLoading && visibleItems.length === 0 ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {Array.from({ length: 10 }).map((_, idx) => (
            <div key={idx} className="rounded-xl border p-2">
              <div className="aspect-square w-full animate-pulse rounded-lg bg-muted" />
              <div className="mt-2 h-3 w-3/4 animate-pulse rounded bg-muted" />
            </div>
          ))}
        </div>
      ) : showAllEmptyState ? (
        <div className="py-12 text-center text-muted-foreground">
          <ImageIcon className="mx-auto mb-3 h-16 w-16 opacity-40" aria-hidden />
          <p className="font-medium">No matches</p>
          <p className="text-sm">Try a different search or clear some filters.</p>
        </div>
      ) : groups ? (
        <div className="space-y-6">
          {groups.map((group) => (
            <section key={group.label}>
              <h2 className="mb-2 border-b pb-1 text-lg font-black" data-testid="library-group-header">
                {group.label} <span className="text-xs font-semibold text-muted-foreground">({group.items.length})</span>
              </h2>
              {group.brandGroups ? (
                <div className="space-y-4">
                  {group.brandGroups.map(({ brand, items }) => (
                    <div key={brand}>
                      <h3 className="mb-1.5 text-sm font-bold text-muted-foreground">{brand}</h3>
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                        {items.map(renderItem)}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                  {group.items.map(renderItem)}
                </div>
              )}
            </section>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {visibleItems.map(renderItem)}
        </div>
      )}

      {canLoadMore && !bankLoading && !showOrganizedState ? (
        <div className="flex justify-center pt-2">
          <Button
            type="button"
            variant="outline"
            disabled={loadingMore}
            onClick={() => void loadMore()}
            data-testid="library-load-more"
          >
            {loadingMore ? "Loading..." : `Load More (${bankCount - bankRows.length} remaining)`}
          </Button>
        </div>
      ) : null}
    </div>
  )
}

function SystemCard({ item }: { item: LibraryItem }) {
  const basketImage: LocalImage = {
    id: item.id,
    display_name: item.name,
    image_url: item.image_url,
    created_at: new Date().toISOString(),
    source: "library-upload",
    category: item.category,
    brand: item.brand,
  }

  return (
    <Card data-testid="library-bank-image" className="group relative overflow-visible">
      <div className="relative aspect-square overflow-hidden rounded-t-xl bg-[repeating-conic-gradient(#f4f4f5_0%_25%,#ffffff_0%_50%)] bg-[length:16px_16px]">
        <SafeProductImage src={item.image_url} alt={item.name} fallbackName={item.name} className="h-full w-full object-contain p-2" />
        <AddToBasketMenu image={basketImage} />
      </div>
      <div className="grid gap-1 p-2">
        <div className="line-clamp-1 text-xs font-semibold" title={item.name}>{item.name}</div>
        <div className="line-clamp-1 text-[11px] text-muted-foreground">
          {[item.brand, item.category ? categoryLabel(item.category) : null].filter(Boolean).join(" · ") || "—"}
        </div>
        <Badge variant="outline" className="w-fit text-[9px]">System</Badge>
      </div>
    </Card>
  )
}

function UploadCard({ image }: { image: LocalImage }) {
  return (
    <Card data-testid="library-image" className="group relative overflow-visible">
      <div className="relative aspect-square overflow-hidden rounded-t-xl bg-muted">
        <SafeProductImage src={image.image_url} alt={image.display_name} fallbackName={image.display_name} />
        <AddToBasketMenu image={image} />
        <button
          type="button"
          onClick={() => {
            deleteLocalImage(image.id)
            toast.success("Removed")
          }}
          className="absolute right-2 top-2 rounded-full bg-[#ED1648] p-1.5 text-white opacity-0 transition group-hover:opacity-100"
          aria-label={`Remove ${image.display_name}`}
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden />
        </button>
      </div>
      <div className="grid gap-1.5 p-2">
        <Input
          value={image.display_name}
          onChange={(event) => updateLocalImage(image.id, { display_name: event.target.value })}
          aria-label={`Name for ${image.display_name}`}
          className="h-7 text-xs"
        />
        <div className="grid grid-cols-2 gap-1">
          <Input
            value={image.brand ?? ""}
            onChange={(event) => updateLocalImage(image.id, { brand: event.target.value || null })}
            placeholder="Brand"
            className="h-7 px-1.5 text-[11px]"
          />
          <Input
            value={image.category ?? ""}
            onChange={(event) => updateLocalImage(image.id, { category: event.target.value || null })}
            placeholder="Category"
            className="h-7 px-1.5 text-[11px]"
          />
        </div>
        <select
          value={image.fmcg_category ?? ""}
          onChange={(event) =>
            updateLocalImage(image.id, {
              fmcg_category: (event.target.value || null) as FmcgCategory | null,
            })
          }
          className="h-7 rounded-[6px] border bg-background px-1.5 text-[11px]"
          aria-label="FMCG category"
        >
          <option value="">FMCG category</option>
          {FMCG_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>{cat}</option>
          ))}
        </select>
        <Badge variant="outline" className="w-fit text-[9px]">My Upload</Badge>
      </div>
    </Card>
  )
}
