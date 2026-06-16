"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { ChevronDown, Image as ImageIcon, Search, Trash2, Upload, X } from "lucide-react"
import { motion, AnimatePresence } from "motion/react"
import { toast } from "sonner"

import { SafeProductImage } from "@/components/common/SafeProductImage"
import { AddToBasketMenu } from "@/components/library/AddToBasketMenu"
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
import { cn } from "@/lib/utils"

const ALL = "__all__"
const PAGE_SIZE = IMAGE_BANK_PAGE_SIZE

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
  local?: LocalImage
}

function bankRowToItem(row: ImageBankRow): LibraryItem {
  return {
    id: `bank-${row.id}`,
    canonical_name: row.canonical_name,
    display_name: row.display_name,
    image_url: row.image_url,
    category: row.category,
    brand: row.brand,
    aliases: row.aliases ?? [],
    variants: row.variants,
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
    category: image.category ?? image.fmcg_category ?? null,
    brand: image.brand ?? null,
    aliases: image.aliases ?? [],
    is_popular_fmcg: image.is_popular_fmcg ?? false,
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

export default function LibraryPage() {
  const uploads = useLocalImages()
  const inputRef = useRef<HTMLInputElement>(null)
  const dragDepth = useRef(0)
  const [tab, setTab] = useState<LibraryTab>("popular")
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>("all")
  const [displayMode, setDisplayMode] = useState<DisplayMode>("compact")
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
  const [uploadOpen, setUploadOpen] = useState(false)
  const [dragging, setDragging] = useState(false)

  const handleFiles = useCallback(async (files: FileList | null, source: LocalImageSource = "library-upload") => {
    if (!files) return
    let count = 0
    for (const file of Array.from(files)) {
      if (!file.type.startsWith("image/")) continue
      await saveLocalImage(file, source)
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
    const handle = setTimeout(() => setDebouncedSearch(search), 250)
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
    const effectiveSource = tab === "uploads" || sourceFilter === "upload" ? "upload" : tab === "needs_details" ? "needs_details" : sourceFilter
    if (effectiveSource === "upload" || effectiveSource === "needs_details") {
      setBankLoading(false)
      setBankRows([])
      setBankCount(0)
      return () => controller.abort()
    }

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
  }, [debouncedSearch, categoryFilter, brandFilter, tab, sourceFilter])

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

  const moreCategoryOptions = useMemo(() => {
    const primaryMatches = new Set(
      PRIMARY_CATEGORIES.flatMap((group) => categoryOptions.filter((option) => matchesCategoryOption(option, group.terms)))
    )
    const preferredMore = MORE_CATEGORY_LABELS.flatMap((label) =>
      categoryOptions.filter((option) => matchesCategoryOption(option, normalizeImageBankQuery(label).split(" ")))
    )
    return Array.from(new Set([...preferredMore, ...categoryOptions.filter((option) => !primaryMatches.has(option))]))
  }, [categoryOptions])

  const effectiveSource: SourceFilter =
    tab === "system" ? "system" : tab === "uploads" ? "upload" : tab === "needs_details" ? "needs_details" : sourceFilter

  const visibleItems = useMemo(() => {
    let items: LibraryItem[] = effectiveSource === "system" ? bankItems : effectiveSource === "upload" || effectiveSource === "needs_details" ? uploadItems : [...uploadItems, ...bankItems]
    if (effectiveSource === "needs_details") items = items.filter((item) => item.local && needsDetails(item.local))

    if (tab === "popular" && !debouncedSearch.trim() && categoryFilter === ALL && brandFilter === ALL) {
      return buildPopularImageBank(items).flatMap((group) => group.items)
    }

    if (debouncedSearch.trim() && (effectiveSource === "all" || effectiveSource === "system")) {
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
  }, [bankItems, uploadItems, effectiveSource, tab, debouncedSearch, categoryFilter, brandFilter, brandPriority])

  const popularGroups = useMemo(() => {
    if (tab !== "popular" || debouncedSearch.trim() || categoryFilter !== ALL || brandFilter !== ALL) return []
    const items: LibraryItem[] = effectiveSource === "system" ? bankItems : effectiveSource === "upload" ? uploadItems : [...uploadItems, ...bankItems]
    return buildPopularImageBank(items)
  }, [tab, debouncedSearch, categoryFilter, brandFilter, effectiveSource, bankItems, uploadItems])

  const needsDetailsItems = useMemo(
    () => sortImageBankResults(uploadItems.filter((item) => item.local && needsDetails(item.local)), debouncedSearch, { brandPriority }),
    [uploadItems, debouncedSearch, brandPriority]
  )
  const uploadsNeedingDetails = needsDetailsItems.length
  const bankFiltered = Boolean(debouncedSearch.trim()) || categoryFilter !== ALL || brandFilter !== ALL
  const canLoadMore = (effectiveSource === "all" || effectiveSource === "system") && bankRows.length < bankCount
  const showUploadTarget = uploadOpen || dragging
  const suggestions = getSuggestedImageBankQueries(debouncedSearch)

  function clearFilters() {
    setSearch("")
    setCategoryFilter(ALL)
    setBrandFilter(ALL)
    setSourceFilter("all")
    setBrandPriority("branded-first")
  }

  function tabCount(id: LibraryTab) {
    if (id === "popular") return visibleItems.length
    if (id === "all") return uploads.length + (bankFiltered ? bankCount : bankTotal || bankCount)
    if (id === "system") return bankFiltered ? bankCount : bankTotal || bankCount
    if (id === "uploads") return uploads.length
    return uploadsNeedingDetails
  }

  function choosePrimaryCategory(group: (typeof PRIMARY_CATEGORIES)[number]) {
    const match = categoryOptions.find((option) => matchesCategoryOption(option, group.terms))
    if (match) setCategoryFilter(match)
  }

  const gridClass =
    displayMode === "compact"
      ? "grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 2xl:grid-cols-10"
      : "grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6"

  return (
    <div
      className="space-y-4 overflow-x-hidden animate-in fade-in slide-in-from-bottom-4 duration-500"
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
          <h1 className="text-3xl font-black tracking-tight text-foreground">Image Library</h1>
          <p className="text-sm text-muted-foreground mt-1">Search ready-to-use FMCG product images for flyers.</p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => setUploadOpen((value) => !value)}
            className="text-xs font-semibold text-[#2D3340] underline-offset-4 hover:underline"
          >
            Drop or paste images here
          </button>
          <Button type="button" onClick={() => inputRef.current?.click()} className="transition-all hover:scale-105 hover:shadow-md">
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

      <div className="sticky top-0 z-20 -mx-2 grid gap-2 border-y bg-background/95 px-2 py-2 backdrop-blur supports-[backdrop-filter]:bg-background/85">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex min-w-[260px] flex-1 items-center gap-2 rounded-full border bg-background px-4 py-0.5 shadow-sm focus-within:ring-1 focus-within:ring-primary focus-within:border-primary transition-all duration-300">
            <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <Input
              placeholder="Search biscuits, Tata Tea, surf, atta 5kg..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="h-10 border-0 bg-transparent px-1 shadow-none focus-visible:ring-0 text-foreground placeholder:text-muted-foreground"
            />
          </div>
          <select
            value={brandFilter}
            onChange={(event) => setBrandFilter(event.target.value)}
            className="h-10 max-w-[170px] rounded-full border bg-background px-3 text-sm text-foreground focus:ring-1 focus:ring-primary focus:outline-none transition-all duration-300"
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
            className="h-10 max-w-[180px] rounded-full border bg-background px-3 text-sm text-foreground focus:ring-1 focus:ring-primary focus:outline-none transition-all duration-300"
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
            className="h-10 rounded-full border bg-background px-3 text-sm text-foreground focus:ring-1 focus:ring-primary focus:outline-none transition-all duration-300"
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
            className="h-10 rounded-full border bg-background px-3 text-sm text-foreground focus:ring-1 focus:ring-primary focus:outline-none transition-all duration-300"
            aria-label="Brand priority"
          >
            <option value="branded-first">Branded First</option>
            <option value="all">All Images</option>
            <option value="generic-only">Generic Only</option>
          </select>
          <div className="inline-flex h-10 rounded-full border bg-background p-1 shadow-sm">
            {(["compact", "comfortable"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setDisplayMode(mode)}
                className={cn(
                  "rounded-full px-3 text-xs font-bold capitalize transition-all duration-300",
                  displayMode === mode ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                {mode}
              </button>
            ))}
          </div>
          <Button type="button" variant="ghost" size="sm" onClick={clearFilters} className="h-10 rounded-full px-4 text-muted-foreground hover:text-foreground">
            <X className="size-4" aria-hidden /> Clear
          </Button>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => {
              setTab("popular")
              setCategoryFilter(ALL)
            }}
            className={cn(
              "shrink-0 rounded-full border px-4 py-1.5 text-xs font-bold transition-all duration-300 ease-out hover:scale-105",
              tab === "popular" && categoryFilter === ALL
                ? "border-primary bg-primary text-primary-foreground shadow-sm"
                : "border-border bg-background text-muted-foreground hover:border-primary/50 hover:bg-primary/5 hover:text-primary"
            )}
          >
            Popular
          </button>
          {PRIMARY_CATEGORIES.map((group) => {
            const active = categoryFilter !== ALL && matchesCategoryOption(categoryFilter, group.terms)
            return (
              <button
                key={group.label}
                type="button"
                onClick={() => choosePrimaryCategory(group)}
                className={cn(
                  "shrink-0 rounded-full border px-4 py-1.5 text-xs font-bold transition-all duration-300 ease-out hover:scale-105",
                  active ? "border-primary bg-primary text-primary-foreground shadow-sm" : "border-border bg-background text-muted-foreground hover:border-primary/50 hover:bg-primary/5 hover:text-primary"
                )}
              >
                {group.label}
              </button>
            )
          })}
          {moreCategoryOptions.length ? (
            <label className="relative shrink-0">
              <span className="sr-only">More Categories</span>
              <select
                value={moreCategoryOptions.includes(categoryFilter) ? categoryFilter : ""}
                onChange={(event) => setCategoryFilter(event.target.value || ALL)}
                className="h-7 appearance-none rounded-full border bg-background pl-3 pr-7 text-xs font-bold text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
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

      <AnimatePresence>
        {showUploadTarget ? (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <motion.div
              animate={dragging ? { scale: 1.02, backgroundColor: "rgb(254 226 226 / 0.8)", borderColor: "#ED1648" } : { scale: 1, backgroundColor: "rgb(254 226 226 / 0.6)", borderColor: "rgba(237, 22, 72, 0.6)" }}
              transition={{ duration: 0.2 }}
            >
              <Card
                className="border-2 border-dashed p-4 text-center cursor-pointer"
                onClick={() => inputRef.current?.click()}
              >
                <Upload className="mx-auto mb-1 h-6 w-6 text-[#ED1648]" aria-hidden />
                <p className="text-sm font-bold text-[#2D3340]">Drop product photos here or paste with Ctrl+V</p>
                <p className="mt-0.5 text-xs text-muted-foreground">PNG / JPG images are saved locally until you use them.</p>
              </Card>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <div className="flex flex-wrap items-center gap-1 border-b">
        {TABS.map((item) => (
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
              "-mb-px inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-semibold transition-all duration-300",
              tab === item.id ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
            )}
          >
            {item.label}
            <span className="rounded-full bg-muted px-1.5 text-[10px] font-bold text-muted-foreground">{tabCount(item.id)}</span>
          </button>
        ))}
      </div>

      {bankError && (effectiveSource === "all" || effectiveSource === "system") ? (
        <p className="rounded-[8px] border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">{bankError}</p>
      ) : null}

      {effectiveSource !== "upload" && effectiveSource !== "needs_details" && !bankLoading ? (
        <p className="text-xs font-semibold text-muted-foreground" data-testid="library-showing-count">
          Showing {bankRows.length} of {bankCount} system image{bankCount === 1 ? "" : "s"}
          {bankFiltered && bankTotal ? ` (${bankTotal} in the full bank)` : ""}
          {effectiveSource === "all" && uploadItems.length ? ` + ${uploadItems.length} upload${uploadItems.length === 1 ? "" : "s"}` : ""}
        </p>
      ) : null}

      {tab === "needs_details" ? (
        <NeedsDetailsList items={needsDetailsItems} />
      ) : bankLoading && visibleItems.length === 0 ? (
        <div className={gridClass}>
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
              <div className={gridClass}>
                {group.items.map((item) => (
                  <LibraryImageCard key={item.id} item={item} displayMode={displayMode} editable={false} />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : visibleItems.length > 0 ? (
        <motion.div
          className={gridClass}
          initial="hidden"
          animate="show"
          variants={{ hidden: {}, show: { transition: { staggerChildren: 0.05 } } }}
        >
          <AnimatePresence mode="popLayout">
            {visibleItems.map((item) => (
              <motion.div
                key={item.id}
                variants={{
                  hidden: { opacity: 0, y: 16, scale: 0.95 },
                  show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.3, ease: [0.22, 1, 0.36, 1] } },
                }}
                exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.2 } }}
                layout
              >
                <LibraryImageCard item={item} displayMode={displayMode} editable={tab === "uploads" && item.source === "upload"} />
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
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
    </div>
  )
}

function LibraryImageCard({ item, displayMode, editable }: { item: LibraryItem; displayMode: DisplayMode; editable: boolean }) {
  const meta = getImageBankPriorityMeta(item)
  const basketImage: LocalImage = item.local ?? {
    id: item.id,
    display_name: item.display_name,
    image_url: item.image_url,
    created_at: item.created_at ?? new Date().toISOString(),
    source: "library-upload",
    category: item.category,
    brand: item.brand,
    aliases: item.aliases ?? [],
  }
  const missing = item.local ? needsDetails(item.local) : !item.brand || !item.category

  return (
    <Card data-testid={item.source === "upload" ? "library-image" : "library-bank-image"} className="group relative overflow-visible rounded-[8px] border bg-card shadow-sm transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-lg">
      <div
        className={cn(
          "relative overflow-hidden rounded-t-[8px] bg-[repeating-conic-gradient(#f4f4f5_0%_25%,#ffffff_0%_50%)] bg-[length:14px_14px]",
          displayMode === "compact" ? "h-[128px]" : "h-[176px]"
        )}
      >
        <SafeProductImage src={item.image_url} alt={item.display_name} fallbackName={item.display_name} className="h-full w-full object-contain p-2" />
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
          <div className="line-clamp-2 min-h-[32px] text-xs font-bold leading-snug text-[#2D3340]" title={item.display_name}>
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
            {item.brand ? <Badge variant="outline" className="h-5 max-w-full truncate border-[#2D3340]/20 text-[10px] text-[#2D3340]">{item.brand}</Badge> : null}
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
      <p className="font-semibold text-[#2D3340]">{search ? "No exact match found" : uploadsOnly ? "No uploaded images yet" : "No images found"}</p>
      <p className="text-sm">{search ? "Try: brand name, product type, or pack size." : uploadsOnly ? "Upload your store product photos." : "Clear filters or upload a product image."}</p>
      {suggestions.length ? (
        <div className="mt-3 flex flex-wrap justify-center gap-1.5">
          {suggestions.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              onClick={() => onSuggestion(suggestion)}
              className="rounded-full border bg-background px-2.5 py-1 text-xs font-bold text-foreground hover:border-primary"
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
