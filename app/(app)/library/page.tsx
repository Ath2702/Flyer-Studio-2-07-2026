"use client"

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Check, ChevronDown, Image as ImageIcon, Loader2, Plus, RefreshCw, Search, ShoppingBasket, Trash2, Upload, X } from "lucide-react"
import { toast } from "sonner"

import { SafeProductImage } from "@/components/common/SafeProductImage"
import { VirtualGrid } from "@/components/catalog/VirtualGrid"
import { AddToBasketMenu } from "@/components/library/AddToBasketMenu"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import {
  IMAGE_BANK_COMPACT_PAGE_SIZE,
  IMAGE_BANK_PAGE_SIZE,
  categoryLabel,
  fetchImageBankFacets,
  searchImageBank,
  type ImageBankRow,
} from "@/lib/image-bank-api"
import { getImageBankPriorityMeta, isGenericImage, sortImageBankResults, type BrandPriorityFilter } from "@/lib/image-bank-priority"
import {
  buildPopularImageBank,
  getSuggestedImageBankQueries,
  normalizeImageBankQuery,
  searchImageBankItems,
  type SearchableImageBankItem,
} from "@/lib/image-bank-search"
import {
  deleteLocalImage,
  saveLocalImage,
  updateLocalImage,
  useLocalImages,
  type LocalImage,
  type LocalImageSource,
} from "@/lib/image-storage"
import { shouldRequestProductLibraryPage } from "@/lib/product-library-search"
import type { BasketSummary } from "@/lib/baskets"
import { dispatchBasketsChanged } from "@/lib/basket-storage"
import { buildQueryCacheKey, cachedQuery } from "@/lib/client/query-cache"
import { cn } from "@/lib/utils"

const ALL = "__all__"
const LIBRARY_SEARCH_DEBOUNCE_MS = 150

type LibraryTab = "popular" | "all" | "system" | "uploads" | "needs_details"
type SourceFilter = "all" | "system" | "upload" | "needs_details"
type DisplayMode = "compact" | "comfortable"

const TABS: Array<{ id: LibraryTab; label: string }> = [
  { id: "popular", label: "Popular" },
  { id: "all", label: "All Images" },
  { id: "system", label: "System Bank" },
  { id: "uploads", label: "My Uploads" },
  { id: "needs_details", label: "Needs Details" },
]

const PRIMARY_CATEGORIES: Array<{ label: string; terms: string[] }> = [
  { label: "Atta/Rice/Dal", terms: ["atta", "flour", "rice", "grain", "dal", "pulse"] },
  { label: "Oil & Ghee", terms: ["oil", "ghee"] },
  { label: "Tea & Coffee", terms: ["tea", "coffee"] },
  { label: "Biscuits", terms: ["biscuit", "cookie"] },
  { label: "Snacks", terms: ["snack", "namkeen", "chips", "noodle"] },
  { label: "Dairy", terms: ["dairy", "milk", "butter", "cheese"] },
  { label: "Beverages", terms: ["beverage", "drink", "juice", "cola"] },
  { label: "Masala", terms: ["masala", "spice"] },
  { label: "Cleaning", terms: ["cleaning", "detergent", "dishwash"] },
  { label: "Personal Care", terms: ["personal", "shampoo", "soap", "toothpaste"] },
]

const MORE_CATEGORY_LABELS = [
  "Baby Care",
  "Frozen",
  "Pickles",
  "Sauces",
  "Shampoo",
  "Soap",
  "Toothpaste",
  "Ready To Eat",
  "Other",
]

interface LibraryItem extends SearchableImageBankItem {
  source: "system" | "upload"
  image_bank_id?: string | null
  thumb_url?: string | null
  needs_details?: boolean | null
  popularity_score?: number | null
  local?: LocalImage
}

function bankRowToItem(row: ImageBankRow): LibraryItem {
  return {
    id: `bank-${row.id}`,
    image_bank_id: row.id,
    canonical_name: row.canonical_name,
    display_name: row.display_name,
    image_url: row.image_url,
    thumb_url: row.thumb_url ?? null,
    category: row.category,
    brand: row.brand,
    aliases: row.aliases ?? [],
    variants: row.variants,
    needs_details: row.needs_details ?? (!row.brand || !row.category),
    popularity_score: row.popularity_score ?? row.quality_score ?? 0,
    source: "system",
    created_at: row.created_at ?? null,
  }
}

function localToItem(image: LocalImage): LibraryItem {
  return {
    id: `local-${image.id}`,
    canonical_name: image.display_name,
    display_name: image.display_name,
    image_url: image.image_url,
    thumb_url: null,
    category: image.category ?? image.fmcg_category ?? null,
    brand: image.brand ?? null,
    aliases: image.aliases ?? [],
    is_popular_fmcg: image.is_popular_fmcg ?? false,
    needs_details: needsDetails(image),
    source: "upload",
    created_at: image.created_at,
    local: image,
  }
}

function needsDetails(image: LocalImage) {
  return !image.brand?.trim() || (!image.category?.trim() && !image.fmcg_category) || !(image.aliases?.length)
}

function matchesCategoryOption(option: string, terms: string[]) {
  const normalized = normalizeImageBankQuery([option, categoryLabel(option)].join(" "))
  return terms.some((term) => normalized.includes(term))
}

function pageSizeForMode(mode: DisplayMode) {
  return mode === "compact" ? IMAGE_BANK_COMPACT_PAGE_SIZE : IMAGE_BANK_PAGE_SIZE
}

function sortForLibrary(tab: LibraryTab, brandPriority: BrandPriorityFilter, isSearchMode = false) {
  if (isSearchMode) return brandPriority === "generic-only" ? "name_az" : "branded_first"
  if (tab === "popular") return "popular"
  if (brandPriority === "branded-first") return "branded_first"
  if (brandPriority === "generic-only") return "name_az"
  return "popular"
}

function basketPayloadFromItem(item: LibraryItem) {
  const variants = item.variants as { price?: number | null; mrp?: number | null } | null | undefined
  const price = typeof variants?.price === "number" ? variants.price : null
  const mrp = typeof variants?.mrp === "number" ? variants.mrp : null
  return {
    product_name: item.display_name,
    image_url: item.image_url,
    thumb_url: item.thumb_url ?? null,
    image_bank_id: item.image_bank_id ?? null,
    brand: item.brand ?? null,
    category: item.category ?? null,
    source: item.image_bank_id ? "library" : "upload",
    price,
    mrp,
    unit: null,
    needs_details: item.needs_details ?? (price == null || mrp == null),
  }
}

export default function LibraryPage() {
  const uploads = useLocalImages()
  const inputRef = useRef<HTMLInputElement>(null)
  const dragDepth = useRef(0)
  const bankRequestSeq = useRef(0)
  const [tab, setTab] = useState<LibraryTab>("all")
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>("all")
  const [displayMode, setDisplayMode] = useState<DisplayMode>("compact")
  // Keep the quick-category row to a few important chips; the rest collapse behind "More".
  const [showAllCategories, setShowAllCategories] = useState(false)
  const [brandPriority, setBrandPriority] = useState<BrandPriorityFilter>("branded-first")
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
  const [bankRetryKey, setBankRetryKey] = useState(0)
  const [selectedItemsById, setSelectedItemsById] = useState<Record<string, LibraryItem>>({})
  const [basketDialogOpen, setBasketDialogOpen] = useState(false)
  const [uploadOpen, setUploadOpen] = useState(false)
  const [dragging, setDragging] = useState(false)
  const normalizedSearch = debouncedSearch.trim()
  const isSearchMode = normalizedSearch.length > 0
  const baseEffectiveSource: SourceFilter =
    tab === "system" ? "system" : tab === "uploads" ? "upload" : tab === "needs_details" ? "needs_details" : sourceFilter
  const effectiveSource: SourceFilter =
    isSearchMode && (baseEffectiveSource === "all" || baseEffectiveSource === "system") ? "system" : baseEffectiveSource

  const handleFiles = useCallback(async (files: FileList | null, source: LocalImageSource = "library-upload") => {
    if (!files) return
    let count = 0
    for (const file of Array.from(files)) {
      if (!file.type.startsWith("image/")) continue
      const imageUrl = await saveLocalImage(file, source)
      if (!imageUrl) {
        toast.error("Could not process this image. Try a smaller file or a different format.")
        return
      }
      count++
    }
    if (count) {
      toast.success(`Added ${count} image${count > 1 ? "s" : ""}. Add brand, category, and aliases so it is easy to find.`)
      setTab("uploads")
      setSourceFilter("upload")
      setUploadOpen(false)
    }
  }, [])

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      if (event.clipboardData?.files.length) void handleFiles(event.clipboardData.files, "pasted")
    }
    document.addEventListener("paste", onPaste)
    return () => document.removeEventListener("paste", onPaste)
  }, [handleFiles])

  useEffect(() => {
    const handle = setTimeout(() => setDebouncedSearch(search), LIBRARY_SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(handle)
  }, [search])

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

  useEffect(() => {
    const controller = new AbortController()
    const requestId = ++bankRequestSeq.current
    if (effectiveSource === "upload" || effectiveSource === "needs_details") {
      setBankLoading(false)
      setBankRows([])
      setBankCount(0)
      return () => controller.abort()
    }

    const pageLimit = pageSizeForMode(displayMode)
    const searchParams = {
      query: debouncedSearch,
      category: categoryFilter === ALL ? "" : categoryFilter,
      brand: brandFilter === ALL ? "" : brandFilter,
      source: "system",
    }
    setBankError(null)
    if (!shouldRequestProductLibraryPage(searchParams)) {
      setBankRows([])
      setBankCount(0)
      setBankLoading(false)
      return () => controller.abort()
    }

    setBankLoading(true)
    searchImageBank(
      {
        q: debouncedSearch,
        category: categoryFilter === ALL ? "" : categoryFilter,
        brand: brandFilter === ALL ? "" : brandFilter,
        source: "system",
        sort: sortForLibrary(tab, brandPriority, isSearchMode),
        offset: 0,
        limit: pageLimit,
      },
      controller.signal
    )
      .then(({ results, count }) => {
        if (requestId !== bankRequestSeq.current || controller.signal.aborted) return
        setBankRows(results)
        setBankCount(count)
      })
      .catch((err: Error) => {
        if (err.name === "AbortError") return
        if (requestId !== bankRequestSeq.current || controller.signal.aborted) return
        setBankError("Could not load the system image bank.")
        setBankRows([])
        setBankCount(0)
      })
      .finally(() => {
        if (requestId === bankRequestSeq.current && !controller.signal.aborted) setBankLoading(false)
      })
    return () => controller.abort()
  }, [debouncedSearch, categoryFilter, brandFilter, effectiveSource, displayMode, brandPriority, tab, isSearchMode, bankRetryKey])

  async function loadMore() {
    const pageLimit = pageSizeForMode(displayMode)
    setLoadingMore(true)
    try {
      const { results, count } = await searchImageBank({
        q: debouncedSearch,
        category: categoryFilter === ALL ? "" : categoryFilter,
        brand: brandFilter === ALL ? "" : brandFilter,
        source: "system",
        sort: sortForLibrary(tab, brandPriority, isSearchMode),
        offset: bankRows.length,
        limit: pageLimit,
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

  const moreCategoryOptions = useMemo(() => {
    const primaryMatches = new Set(
      PRIMARY_CATEGORIES.flatMap((group) => categoryOptions.filter((option) => matchesCategoryOption(option, group.terms)))
    )
    const preferredMore = MORE_CATEGORY_LABELS.flatMap((label) =>
      categoryOptions.filter((option) => matchesCategoryOption(option, normalizeImageBankQuery(label).split(" ")))
    )
    return Array.from(new Set([...preferredMore, ...categoryOptions.filter((option) => !primaryMatches.has(option))]))
  }, [categoryOptions])

  const visibleItems = useMemo(() => {
    let items: LibraryItem[] = effectiveSource === "system" ? bankItems : effectiveSource === "upload" || effectiveSource === "needs_details" ? uploadItems : [...uploadItems, ...bankItems]
    if (effectiveSource === "needs_details") items = items.filter((item) => item.local && needsDetails(item.local))

    if (tab === "popular" && !isSearchMode && categoryFilter === ALL && brandFilter === ALL) {
      return buildPopularImageBank(items).flatMap((group) => group.items)
    }

    if (isSearchMode && (effectiveSource === "all" || effectiveSource === "system")) {
      const rankedBankItems = brandPriority === "generic-only" ? bankItems.filter(isGenericImage) : bankItems
      if (effectiveSource === "system") return rankedBankItems
      const uploadMatches = searchImageBankItems(uploadItems, {
        query: debouncedSearch,
        category: categoryFilter === ALL ? "" : categoryFilter,
        brand: brandFilter === ALL ? "" : brandFilter,
        source: "upload",
        brandPriority,
      })
      return [...rankedBankItems, ...uploadMatches]
    }

    return searchImageBankItems(items, {
      query: debouncedSearch,
      category: categoryFilter === ALL ? "" : categoryFilter,
      brand: brandFilter === ALL ? "" : brandFilter,
      source: effectiveSource === "all" || effectiveSource === "needs_details" ? "all" : effectiveSource,
      brandPriority,
    })
  }, [bankItems, uploadItems, effectiveSource, tab, debouncedSearch, isSearchMode, categoryFilter, brandFilter, brandPriority])

  const popularSourceItems = useMemo(
    () => (effectiveSource === "system" ? bankItems : effectiveSource === "upload" ? uploadItems : [...uploadItems, ...bankItems]),
    [bankItems, effectiveSource, uploadItems]
  )
  const popularCount = useMemo(
    () => buildPopularImageBank([...uploadItems, ...bankItems]).reduce((count, group) => count + group.items.length, 0),
    [bankItems, uploadItems]
  )
  const popularGroups = useMemo(() => {
    if (tab !== "popular" || isSearchMode || categoryFilter !== ALL || brandFilter !== ALL) return []
    return buildPopularImageBank(popularSourceItems)
  }, [tab, isSearchMode, categoryFilter, brandFilter, popularSourceItems])

  const needsDetailsItems = useMemo(
    () => sortImageBankResults(uploadItems.filter((item) => item.local && needsDetails(item.local)), debouncedSearch, { brandPriority }),
    [uploadItems, debouncedSearch, brandPriority]
  )
  const selectedItems = useMemo(() => Object.values(selectedItemsById), [selectedItemsById])
  const uploadsNeedingDetails = needsDetailsItems.length
  const bankFiltered = isSearchMode || categoryFilter !== ALL || brandFilter !== ALL
  const canLoadMore = (effectiveSource === "all" || effectiveSource === "system") && bankRows.length < bankCount
  const showUploadTarget = uploadOpen || dragging
  const suggestions = getSuggestedImageBankQueries(debouncedSearch)
  const isRefreshingBankRows = bankLoading && bankRows.length > 0

  function clearFilters() {
    setSearch("")
    setTab("all")
    setCategoryFilter(ALL)
    setBrandFilter(ALL)
    setSourceFilter("all")
    setBrandPriority("branded-first")
  }

  function handleSearchChange(value: string) {
    setSearch(value)
    if (!value.trim() && search.trim() && tab === "popular") {
      setTab("all")
      setSourceFilter("all")
    }
  }

  function tabCount(id: LibraryTab) {
    if (id === "popular") return popularCount
    if (id === "all") return uploads.length + (bankFiltered ? bankCount : bankTotal || bankCount)
    if (id === "system") return bankFiltered ? bankCount : bankTotal || bankCount
    if (id === "uploads") return uploads.length
    return uploadsNeedingDetails
  }

  function choosePrimaryCategory(group: (typeof PRIMARY_CATEGORIES)[number]) {
    const match = categoryOptions.find((option) => matchesCategoryOption(option, group.terms))
    if (match) setCategoryFilter(match)
  }

  function toggleSelectedItem(item: LibraryItem) {
    setSelectedItemsById((current) => {
      if (current[item.id]) {
        const next = { ...current }
        delete next[item.id]
        return next
      }
      return { ...current, [item.id]: item }
    })
  }

  function clearSelectedItems() {
    setSelectedItemsById({})
  }

  const gridClass =
    displayMode === "compact"
      ? "grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 2xl:grid-cols-10"
      : "grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6"
  const virtualMinWidth = displayMode === "compact" ? 132 : 176
  const virtualRowHeight = displayMode === "compact" ? 250 : 318

  return (
    <div
      className="space-y-4 overflow-x-hidden animate-fade-in"
      onDragEnter={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return
        dragDepth.current += 1
        setDragging(true)
      }}
      onDragLeave={() => {
        dragDepth.current = Math.max(0, dragDepth.current - 1)
        if (dragDepth.current === 0) setDragging(false)
      }}
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes("Files")) event.preventDefault()
      }}
      onDrop={(event) => {
        if (!event.dataTransfer.files.length) return
        event.preventDefault()
        dragDepth.current = 0
        setDragging(false)
        void handleFiles(event.dataTransfer.files)
      }}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-black tracking-tight text-foreground">Image Library</h1>
          <p className="text-xs text-muted-foreground">Search ready-to-use FMCG product images for flyers.</p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => setUploadOpen((value) => !value)}
            className="text-xs font-semibold text-foreground underline-offset-4 hover:underline"
          >
            Drop or paste images here
          </button>
          <Button type="button" onClick={() => inputRef.current?.click()} className="bg-[#ED1648] hover:bg-[#d81240]">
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
      </div>

      <div className="sticky top-0 z-20 -mx-2 grid gap-2 border-y bg-background/95 px-2 py-2 shadow-sm backdrop-blur supports-[backdrop-filter]:bg-background/85">
        <div className="flex flex-wrap items-center gap-2">
          <div
            data-testid="library-product-search-shell"
            className="flex min-w-[260px] flex-1 items-center gap-2 rounded-[8px] border border-[#FACC15] bg-card px-3 shadow-[0_0_0_1px_rgba(250,204,21,0.35)] transition focus-within:ring-2 focus-within:ring-[#FACC15]/45"
          >
            <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <Input
              placeholder="Search biscuits, Tata Tea, surf, atta 5kg..."
              value={search}
              onChange={(event) => handleSearchChange(event.target.value)}
              className="h-10 border-0 px-0 shadow-none focus-visible:ring-0"
            />
          </div>
          <select
            value={brandFilter}
            onChange={(event) => setBrandFilter(event.target.value)}
            className="h-10 max-w-[170px] rounded-[8px] border bg-card px-2 text-sm text-foreground"
            aria-label="Brand"
          >
            <option value={ALL}>All brands</option>
            {brandOptions.map((brand) => (
              <option key={brand} value={brand}>{brand}</option>
            ))}
          </select>
          <select
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
            className="h-10 max-w-[180px] rounded-[8px] border bg-card px-2 text-sm text-foreground"
            aria-label="Category"
          >
            <option value={ALL}>All categories</option>
            {categoryOptions.map((category) => (
              <option key={category} value={category}>{categoryLabel(category)}</option>
            ))}
          </select>
          <select
            value={sourceFilter}
            onChange={(event) => {
              const next = event.target.value as SourceFilter
              setSourceFilter(next)
              if (next === "upload") setTab("uploads")
              else if (next === "system") setTab("system")
              else if (next === "needs_details") setTab("needs_details")
            }}
            className="h-10 rounded-[8px] border bg-card px-2 text-sm text-foreground"
            aria-label="Source"
          >
            <option value="all">All</option>
            <option value="system">System Bank</option>
            <option value="upload">My Uploads</option>
            <option value="needs_details">Needs Details</option>
          </select>
          <select
            value={brandPriority}
            onChange={(event) => setBrandPriority(event.target.value as BrandPriorityFilter)}
            className="h-10 rounded-[8px] border bg-card px-2 text-sm text-foreground"
            aria-label="Brand priority"
          >
            <option value="branded-first">Branded First</option>
            <option value="all">All Images</option>
            <option value="generic-only">Generic Only</option>
          </select>
          <div className="inline-flex h-10 rounded-[8px] border bg-card p-1">
            {(["compact", "comfortable"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setDisplayMode(mode)}
                className={cn(
                  "rounded-[6px] px-2.5 text-xs font-bold capitalize transition",
                  displayMode === mode ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {mode}
              </button>
            ))}
          </div>
          <Button type="button" variant="ghost" size="sm" onClick={clearFilters} className="h-10 text-foreground">
            <X className="size-4" aria-hidden /> Clear
          </Button>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => {
              setTab("popular")
              setCategoryFilter(ALL)
              setSourceFilter("all")
            }}
            className={cn(
              "shrink-0 rounded-full border px-3 py-1 text-xs font-bold transition",
              tab === "popular" && !isSearchMode && categoryFilter === ALL
                ? "border-[#ED1648] bg-[#ED1648] text-white"
                : "bg-card text-foreground hover:border-[#ED1648]"
            )}
          >
            Popular
          </button>
          {(showAllCategories ? PRIMARY_CATEGORIES : PRIMARY_CATEGORIES.slice(0, 5)).map((group) => {
            const active = categoryFilter !== ALL && matchesCategoryOption(categoryFilter, group.terms)
            return (
              <button
                key={group.label}
                type="button"
                onClick={() => choosePrimaryCategory(group)}
                className={cn(
                  "shrink-0 rounded-full border px-3 py-1 text-xs font-bold transition",
                  active ? "border-[#ED1648] bg-[#ED1648] text-white" : "bg-card text-foreground hover:border-[#ED1648]"
                )}
              >
                {group.label}
              </button>
            )
          })}
          {PRIMARY_CATEGORIES.length > 5 ? (
            <button
              type="button"
              onClick={() => setShowAllCategories((value) => !value)}
              className="shrink-0 rounded-full border bg-card px-3 py-1 text-xs font-bold text-foreground transition hover:border-[#ED1648]"
              aria-expanded={showAllCategories}
            >
              {showAllCategories ? "Less" : "More"}
            </button>
          ) : null}
          {moreCategoryOptions.length ? (
            <label className="relative shrink-0">
              <span className="sr-only">More Categories</span>
              <select
                value={moreCategoryOptions.includes(categoryFilter) ? categoryFilter : ""}
                onChange={(event) => setCategoryFilter(event.target.value || ALL)}
                className="h-7 appearance-none rounded-full border bg-card pl-3 pr-7 text-xs font-bold text-foreground"
              >
                <option value="">More Categories</option>
                {moreCategoryOptions.map((category) => (
                  <option key={category} value={category}>{categoryLabel(category)}</option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2 top-1.5 size-4 text-muted-foreground" aria-hidden />
            </label>
          ) : null}
        </div>
      </div>

      {showUploadTarget ? (
        <Card
          className="border-2 border-dashed border-primary/60 bg-primary/10 p-4 text-center animate-rise-in"
          onClick={() => inputRef.current?.click()}
        >
          <Upload className="mx-auto mb-1 h-6 w-6 text-[#ED1648]" aria-hidden />
          <p className="text-sm font-bold text-foreground">Drop product photos here or paste with Ctrl+V</p>
          <p className="mt-0.5 text-xs text-muted-foreground">PNG / JPG images are saved locally until you use them.</p>
        </Card>
      ) : null}

      <div className="flex flex-wrap items-center gap-1 border-b">
        {TABS.map((item) => {
          const label = item.id === tab && (item.id === "popular" || item.id === "all") && isSearchMode ? "Search Results" : item.label
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id)
                if (item.id === "popular" || item.id === "all") setSourceFilter("all")
                if (item.id === "system") setSourceFilter("system")
                if (item.id === "uploads") setSourceFilter("upload")
                if (item.id === "needs_details") setSourceFilter("needs_details")
              }}
              className={cn(
                "-mb-px inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-semibold transition",
                tab === item.id ? "border-[#ED1648] text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
              )}
            >
              {label}
              <span className="rounded-full bg-muted px-1.5 text-[10px] font-bold text-muted-foreground">{tabCount(item.id)}</span>
            </button>
          )
        })}
      </div>

      {bankError && (effectiveSource === "all" || effectiveSource === "system") ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900"
        >
          <span>{bankError}</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setBankRetryKey((value) => value + 1)}
            className="h-8 border-amber-300 bg-amber-100 text-amber-950 hover:bg-amber-200"
          >
            <RefreshCw className="size-3.5" aria-hidden /> Retry
          </Button>
        </div>
      ) : null}

      {effectiveSource !== "upload" && effectiveSource !== "needs_details" && !bankLoading ? (
        <p className="text-xs font-semibold text-muted-foreground" data-testid="library-showing-count">
          {isSearchMode ? "Search results: " : ""}Showing {bankRows.length} of {bankCount} system image{bankCount === 1 ? "" : "s"}
          {bankFiltered && bankTotal ? ` (${bankTotal} in the full bank)` : ""}
          {effectiveSource === "all" && uploadItems.length ? ` + ${uploadItems.length} upload${uploadItems.length === 1 ? "" : "s"}` : ""}
        </p>
      ) : null}
      {isRefreshingBankRows ? (
        <p role="status" className="text-xs font-semibold text-[#22C55E]">
          Searching...
        </p>
      ) : null}

      {tab === "needs_details" ? (
        <NeedsDetailsList items={needsDetailsItems} />
      ) : bankLoading && visibleItems.length === 0 ? (
        <div className={cn(gridClass, "stagger-reveal")}>
          {Array.from({ length: displayMode === "compact" ? 24 : 12 }).map((_, idx) => (
            <div key={idx} className="rounded-[8px] border bg-card p-2">
              <div className={cn("w-full animate-pulse rounded-[6px] bg-muted", displayMode === "compact" ? "h-32" : "h-44")} />
              <div className="mt-2 h-3 w-3/4 animate-pulse rounded bg-muted" />
            </div>
          ))}
        </div>
      ) : popularGroups.length ? (
        <div className="space-y-5">
          {popularGroups.map((group) => (
            <section key={group.label}>
              <h2 className="mb-2 text-sm font-black text-foreground">
                {group.label} <span className="text-xs font-semibold text-muted-foreground">({group.items.length})</span>
              </h2>
              <div className={cn(gridClass, "stagger-reveal")}>
                {group.items.map((item) => (
                  <LibraryImageCard
                    key={item.id}
                    item={item}
                    displayMode={displayMode}
                    editable={false}
                    selected={Boolean(selectedItemsById[item.id])}
                    onToggleSelect={toggleSelectedItem}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : visibleItems.length > 0 ? (
        <VirtualGrid
          items={visibleItems}
          minItemWidth={virtualMinWidth}
          rowHeight={virtualRowHeight}
          gap={displayMode === "compact" ? 8 : 12}
          getKey={(item) => item.id}
          renderItem={(item) => (
            <LibraryImageCard
              item={item}
              displayMode={displayMode}
              editable={tab === "uploads" && item.source === "upload"}
              selected={Boolean(selectedItemsById[item.id])}
              onToggleSelect={toggleSelectedItem}
            />
          )}
        />
      ) : (
        <EmptyState
          search={debouncedSearch}
          source={effectiveSource}
          suggestions={suggestions}
          onSuggestion={(value) => setSearch(value)}
          onUpload={() => inputRef.current?.click()}
        />
      )}

      {canLoadMore && !bankLoading && tab !== "needs_details" ? (
        <div className="flex justify-center pt-2">
          <Button type="button" variant="outline" disabled={loadingMore} onClick={() => void loadMore()} data-testid="library-load-more">
            {loadingMore ? "Loading..." : `Load More (${bankCount - bankRows.length} remaining)`}
          </Button>
        </div>
      ) : null}

      {selectedItems.length ? (
        <SelectedBasketBar
          count={selectedItems.length}
          onAdd={() => setBasketDialogOpen(true)}
          onClear={clearSelectedItems}
        />
      ) : null}
      <LibraryAddToBasketDialog
        open={basketDialogOpen}
        onOpenChange={setBasketDialogOpen}
        items={selectedItems}
        onAdded={clearSelectedItems}
      />
    </div>
  )
}

const LibraryImageCard = memo(function LibraryImageCard({
  item,
  displayMode,
  editable,
  selected,
  onToggleSelect,
}: {
  item: LibraryItem
  displayMode: DisplayMode
  editable: boolean
  selected: boolean
  onToggleSelect: (item: LibraryItem) => void
}) {
  const meta = getImageBankPriorityMeta(item)
  const basketImage: LocalImage & { image_bank_id?: string | null; thumb_url?: string | null; needs_details?: boolean | null } = item.local ?? {
    id: item.id,
    display_name: item.display_name,
    image_url: item.image_url,
    created_at: item.created_at ?? new Date().toISOString(),
    source: "library-upload",
    category: item.category,
    brand: item.brand,
    aliases: item.aliases ?? [],
    image_bank_id: item.image_bank_id ?? null,
    thumb_url: item.thumb_url ?? null,
    needs_details: item.needs_details ?? true,
  }
  const missing = item.local ? needsDetails(item.local) : !item.brand || !item.category

  return (
    <Card
      data-testid={item.source === "upload" ? "library-image" : "library-bank-image"}
      className={cn(
        "group relative overflow-visible rounded-[8px] border bg-card shadow-none transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:shadow-primary/10",
        selected && "border-[#ED1648] ring-1 ring-[#ED1648]"
      )}
    >
      <div
        className={cn(
          "relative overflow-hidden rounded-t-[8px] bg-[repeating-conic-gradient(#f4f4f5_0%_25%,#ffffff_0%_50%)] bg-[length:14px_14px] dark:bg-[repeating-conic-gradient(#27272a_0%_25%,#18181b_0%_50%)]",
          displayMode === "compact" ? "h-[128px]" : "h-[176px]"
        )}
      >
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation()
            onToggleSelect(item)
          }}
          className={cn(
            "absolute left-2 top-2 z-10 grid size-7 place-items-center rounded-[6px] border bg-background/90 shadow-sm transition",
            selected ? "border-[#ED1648] bg-[#ED1648] text-white" : "border-border text-muted-foreground hover:border-[#ED1648]"
          )}
          aria-label={selected ? `Deselect ${item.display_name}` : `Select ${item.display_name}`}
          aria-pressed={selected}
        >
          {selected ? <Check className="size-4" aria-hidden /> : <Plus className="size-4" aria-hidden />}
        </button>
        <SafeProductImage src={item.thumb_url || item.image_url} alt={item.display_name} fallbackName={item.display_name} className="h-full w-full object-contain p-2" />
        <AddToBasketMenu image={basketImage} />
        {item.local ? (
          <button
            type="button"
            onClick={() => {
              deleteLocalImage(item.local!.id)
              toast.success("Removed")
            }}
            className="absolute right-2 top-2 grid size-7 place-items-center rounded-full bg-[#ED1648] text-white opacity-0 shadow-sm transition group-hover:opacity-100"
            aria-label={`Remove ${item.display_name}`}
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden />
          </button>
        ) : null}
      </div>
      <div className="grid gap-1.5 p-2">
        {editable && item.local ? (
          <Input
            value={item.local.display_name}
            onChange={(event) => updateLocalImage(item.local!.id, { display_name: event.target.value })}
            aria-label={`Name for ${item.display_name}`}
            className="h-7 text-xs"
          />
        ) : (
          <div className="line-clamp-2 min-h-[32px] text-xs font-bold leading-snug text-foreground" title={item.display_name}>
            {item.display_name}
          </div>
        )}
        {editable && item.local ? (
          <div className="grid grid-cols-2 gap-1">
            <Input
              value={item.local.brand ?? ""}
              onChange={(event) => updateLocalImage(item.local!.id, { brand: event.target.value || null })}
              placeholder="Brand"
              className="h-7 px-1.5 text-[11px]"
            />
            <Input
              value={item.local.category ?? ""}
              onChange={(event) => updateLocalImage(item.local!.id, { category: event.target.value || null })}
              placeholder="Category"
              className="h-7 px-1.5 text-[11px]"
            />
          </div>
        ) : (
          <div className="flex min-h-5 flex-wrap items-center gap-1">
            {item.brand ? <Badge variant="outline" className="h-5 max-w-full truncate border-border text-[10px] text-foreground">{item.brand}</Badge> : null}
            {item.category ? <Badge variant="outline" className="h-5 max-w-full truncate text-[10px]">{categoryLabel(item.category)}</Badge> : null}
          </div>
        )}
        {editable && item.local ? (
          <Input
            value={(item.local.aliases ?? []).join(", ")}
            onChange={(event) =>
              updateLocalImage(item.local!.id, {
                aliases: event.target.value.split(",").map((value) => value.trim()).filter(Boolean),
              })
            }
            placeholder="Aliases: chai, tel, bhujia"
            className="h-7 px-1.5 text-[11px]"
          />
        ) : null}
        <div className="flex flex-wrap items-center gap-1">
          <Badge variant="outline" className="h-5 text-[9px]">{item.source === "system" ? "System" : "Upload"}</Badge>
          {meta.is_popular_fmcg ? <Badge className="h-5 bg-[#ED1648] text-[9px] text-white">Popular</Badge> : null}
          {isGenericImage(item) ? <Badge variant="outline" className="h-5 text-[9px]">Generic</Badge> : null}
          {missing ? <Badge variant="destructive" className="h-5 text-[9px]">Needs Details</Badge> : null}
        </div>
      </div>
    </Card>
  )
})

function SelectedBasketBar({
  count,
  onAdd,
  onClear,
}: {
  count: number
  onAdd: () => void
  onClear: () => void
}) {
  return (
    <div className="fixed bottom-4 left-1/2 z-40 flex w-[min(620px,calc(100vw-24px))] -translate-x-1/2 items-center justify-between gap-3 rounded-[8px] border border-border bg-card px-4 py-3 shadow-xl">
      <div className="min-w-0 text-sm font-bold text-foreground">
        {count} product{count === 1 ? "" : "s"} selected
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Button type="button" size="sm" onClick={onAdd} className="bg-[#ED1648] hover:bg-[#d81240]">
          <ShoppingBasket className="size-4" aria-hidden /> Add to Basket
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={onClear}>
          Clear
        </Button>
      </div>
    </div>
  )
}

function LibraryAddToBasketDialog({
  open,
  onOpenChange,
  items,
  onAdded,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  items: LibraryItem[]
  onAdded: () => void
}) {
  const [baskets, setBaskets] = useState<BasketSummary[]>([])
  const [selectedBasketId, setSelectedBasketId] = useState("")
  const [newBasketName, setNewBasketName] = useState("")
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!open) return
    setLoading(true)
    cachedQuery(buildQueryCacheKey({ route: "/api/baskets", storeId: "current" }), async () => {
      const response = await fetch("/api/baskets")
      if (!response.ok) return []
      const data = await response.json()
      return (data.baskets ?? []) as BasketSummary[]
    })
      .then((nextBaskets) => {
        setBaskets(nextBaskets)
        setSelectedBasketId(nextBaskets[0]?.id ?? "__new__")
      })
      .catch(() => {
        setBaskets([])
        setSelectedBasketId("__new__")
      })
      .finally(() => setLoading(false))
  }, [open])

  async function addProducts() {
    if (items.length === 0) return
    const payloadItems = items.map(basketPayloadFromItem)
    const creating = selectedBasketId === "__new__"
    const basketName = creating ? newBasketName.trim() : baskets.find((basket) => basket.id === selectedBasketId)?.name ?? "basket"
    if (creating && !basketName) {
      toast.error("Add a basket name first.")
      return
    }
    if (!creating && !selectedBasketId) {
      toast.error("Choose a basket to add products.")
      return
    }

    setSubmitting(true)
    try {
      const response = creating
        ? await fetch("/api/baskets", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: basketName, items: payloadItems }),
          })
        : await fetch(`/api/baskets/${selectedBasketId}/items`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ items: payloadItems }),
          })
      const data = await response.json().catch(() => null)
      if (!response.ok) {
        toast.error(data?.error ?? "Could not add products to basket")
        return
      }
      const added = creating ? payloadItems.length : data?.added ?? payloadItems.length
      const duplicates = creating ? 0 : data?.duplicates ?? 0
      if (duplicates > 0) {
        toast.success(`${added} added, ${duplicates} already existed in ${basketName}`)
      } else {
        toast.success(`Added ${added} product${added === 1 ? "" : "s"} to ${basketName}`)
      }
      dispatchBasketsChanged()
      onAdded()
      onOpenChange(false)
      setNewBasketName("")
    } finally {
      setSubmitting(false)
    }
  }

  const creating = selectedBasketId === "__new__"

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[min(420px,94vw)] rounded-[8px]">
        <DialogHeader>
          <DialogTitle>Add products to basket</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3">
          <label className="grid gap-1 text-sm font-semibold text-foreground">
            Choose basket
            <select
              className="h-10 rounded-[8px] border border-input bg-background px-3 text-sm font-medium text-foreground"
              value={selectedBasketId}
              onChange={(event) => setSelectedBasketId(event.target.value)}
              disabled={loading}
            >
              {baskets.map((basket) => (
                <option key={basket.id} value={basket.id}>
                  {basket.name}
                </option>
              ))}
              <option value="__new__">+ Create new basket</option>
            </select>
          </label>
          {creating ? (
            <Input
              value={newBasketName}
              onChange={(event) => setNewBasketName(event.target.value)}
              placeholder="Weekend Big Deals"
              aria-label="New basket name"
            />
          ) : null}
          <div className="rounded-[8px] bg-muted px-3 py-2 text-sm font-semibold text-muted-foreground">
            Products selected: {items.length}
          </div>
          {loading ? (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="size-3 animate-spin" aria-hidden /> Loading baskets...
            </div>
          ) : null}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
            Cancel
          </Button>
          <Button type="button" onClick={() => void addProducts()} disabled={submitting || loading || items.length === 0}>
            {submitting ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <ShoppingBasket className="size-4" aria-hidden />}
            Add to Basket
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function NeedsDetailsList({ items }: { items: LibraryItem[] }) {
  if (items.length === 0) {
    return (
      <div className="py-12 text-center text-muted-foreground">
        <ImageIcon className="mx-auto mb-3 h-14 w-14 opacity-40" aria-hidden />
        <p className="font-medium">All images are organized.</p>
        <p className="text-sm">New uploads missing brand, category, or aliases will appear here.</p>
      </div>
    )
  }

  return (
    <div className="overflow-hidden rounded-[8px] border bg-card">
      {items.map((item) => {
        if (!item.local) return null
        const missing = [
          !item.local.brand?.trim() ? "brand" : null,
          !item.local.category?.trim() && !item.local.fmcg_category ? "category" : null,
          !item.local.aliases?.length ? "aliases" : null,
        ].filter(Boolean)
        return (
          <div key={item.id} className="grid gap-2 border-b p-2 last:border-b-0 sm:grid-cols-[56px_minmax(0,1fr)_180px_180px_220px_auto] sm:items-center">
            <div className="size-14 overflow-hidden rounded-[6px] bg-muted">
              <SafeProductImage src={item.image_url} alt={item.display_name} fallbackName={item.display_name} className="h-full w-full object-contain p-1" />
            </div>
            <div className="min-w-0">
              <Input
                value={item.local.display_name}
                onChange={(event) => updateLocalImage(item.local!.id, { display_name: event.target.value })}
                className="h-8 text-xs font-semibold"
              />
              <div className="mt-1 text-[11px] text-muted-foreground">Missing: {missing.join(", ")}</div>
            </div>
            <Input
              value={item.local.brand ?? ""}
              onChange={(event) => updateLocalImage(item.local!.id, { brand: event.target.value || null })}
              placeholder="Add brand"
              className="h-8 text-xs"
            />
            <Input
              value={item.local.category ?? ""}
              onChange={(event) => updateLocalImage(item.local!.id, { category: event.target.value || null })}
              placeholder="Add category"
              className="h-8 text-xs"
            />
            <Input
              value={(item.local.aliases ?? []).join(", ")}
              onChange={(event) =>
                updateLocalImage(item.local!.id, {
                  aliases: event.target.value.split(",").map((value) => value.trim()).filter(Boolean),
                })
              }
              placeholder="Add aliases"
              className="h-8 text-xs"
            />
            <div className="flex items-center gap-1">
              <Button
                type="button"
                size="sm"
                variant={item.local.is_popular_fmcg ? "default" : "outline"}
                className={cn(item.local.is_popular_fmcg && "bg-[#ED1648] hover:bg-[#d81240]")}
                onClick={() => updateLocalImage(item.local!.id, { is_popular_fmcg: !item.local!.is_popular_fmcg })}
              >
                Mark as Popular
              </Button>
            </div>
          </div>
        )
      })}
    </div>
  )
}

function EmptyState({
  search,
  source,
  suggestions,
  onSuggestion,
  onUpload,
}: {
  search: string
  source: SourceFilter
  suggestions: string[]
  onSuggestion: (value: string) => void
  onUpload: () => void
}) {
  const uploadsOnly = source === "upload"
  return (
    <div className="py-12 text-center text-muted-foreground">
      <ImageIcon className="mx-auto mb-3 h-14 w-14 opacity-40" aria-hidden />
      <p className="font-semibold text-foreground">{search ? "No exact match found" : uploadsOnly ? "No uploaded images yet" : "No images found"}</p>
      <p className="text-sm">{search ? "Try: brand name, product type, or pack size." : uploadsOnly ? "Upload your store product photos." : "Clear filters or upload a product image."}</p>
      {suggestions.length ? (
        <div className="mt-3 flex flex-wrap justify-center gap-1.5">
          {suggestions.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              onClick={() => onSuggestion(suggestion)}
              className="rounded-full border bg-card px-2.5 py-1 text-xs font-bold text-foreground hover:border-[#ED1648]"
            >
              {categoryLabel(suggestion)}
            </button>
          ))}
        </div>
      ) : null}
      {uploadsOnly ? (
        <Button type="button" onClick={onUpload} className="mt-4 bg-[#ED1648] hover:bg-[#d81240]">
          <Upload className="size-4" aria-hidden /> Upload Product Image
        </Button>
      ) : null}
    </div>
  )
}
