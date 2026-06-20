import type { ImageBankRow } from "@/lib/image-bank-api"

export type ProductLibrarySource = "all" | "system" | "upload" | "needs_details"
export type ProductLibrarySort = "branded_first" | "popular" | "newest" | "name_az"

export interface ProductLibrarySearchParams {
  query?: string
  q?: string
  category?: string
  brand?: string
  source?: ProductLibrarySource | string
  sort?: ProductLibrarySort | string
  limit?: number
  offset?: number
}

export interface ProductLibrarySearchResult {
  items: ImageBankRow[]
  results: ImageBankRow[]
  count: number
  totalApprox?: number
  nextOffset: number | null
}

const DEFAULT_LIMIT = 48
const MAX_LIMIT = 60
const MAX_CACHE_ENTRIES = 80
const CACHE_TTL_MS = 2 * 60 * 1000

const searchCache = new Map<string, { createdAt: number; result: ProductLibrarySearchResult }>()

function clean(value: unknown) {
  return typeof value === "string" ? value.trim() : ""
}

function normalizeLimit(limit: unknown) {
  const parsed = typeof limit === "number" && Number.isFinite(limit) ? Math.floor(limit) : DEFAULT_LIMIT
  return Math.min(Math.max(parsed, 1), MAX_LIMIT)
}

function normalizeOffset(offset: unknown) {
  return typeof offset === "number" && Number.isFinite(offset) && offset > 0 ? Math.floor(offset) : 0
}

function normalizeParams(params: ProductLibrarySearchParams) {
  const rawQuery = clean(params.query ?? params.q)
  const query = rawQuery.length >= 2 ? rawQuery : ""
  const category = clean(params.category)
  const brand = clean(params.brand)
  const source = clean(params.source || "system") || "system"
  const sort = clean(params.sort || "branded_first") || "branded_first"
  const limit = normalizeLimit(params.limit)
  const offset = normalizeOffset(params.offset)

  return { query, rawQuery, category, brand, source, sort, limit, offset }
}

export function shouldRequestProductLibraryPage(params: ProductLibrarySearchParams) {
  const normalized = normalizeParams(params)
  if (normalized.rawQuery && normalized.rawQuery.length < 2) {
    return Boolean(
      normalized.category ||
        normalized.brand ||
        (normalized.source && normalized.source !== "all" && normalized.source !== "system")
    )
  }
  return true
}

export function buildProductLibrarySearchCacheKey(params: ProductLibrarySearchParams) {
  const normalized = normalizeParams(params)
  return [
    normalized.query.toLowerCase(),
    normalized.category.toLowerCase(),
    normalized.brand.toLowerCase(),
    normalized.source.toLowerCase(),
    normalized.sort.toLowerCase(),
    normalized.limit,
    normalized.offset,
  ].join("|")
}

export function clearProductLibrarySearchCache() {
  searchCache.clear()
}

function remember(key: string, result: ProductLibrarySearchResult) {
  if (searchCache.size >= MAX_CACHE_ENTRIES) {
    const oldest = searchCache.keys().next().value as string | undefined
    if (oldest) searchCache.delete(oldest)
  }
  searchCache.set(key, { createdAt: Date.now(), result })
}

export async function searchProductLibrary(
  params: ProductLibrarySearchParams,
  signal?: AbortSignal
): Promise<ProductLibrarySearchResult> {
  const normalized = normalizeParams(params)
  const key = buildProductLibrarySearchCacheKey(params)
  const cached = searchCache.get(key)
  if (cached && Date.now() - cached.createdAt < CACHE_TTL_MS) {
    return cached.result
  }

  const url = new URL("/api/image-bank/search", window.location.origin)
  if (normalized.query) url.searchParams.set("q", normalized.query)
  if (normalized.category) url.searchParams.set("category", normalized.category)
  if (normalized.brand) url.searchParams.set("brand", normalized.brand)
  if (normalized.source) url.searchParams.set("source", normalized.source)
  if (normalized.sort) url.searchParams.set("sort", normalized.sort)
  if (normalized.offset > 0) url.searchParams.set("offset", String(normalized.offset))
  url.searchParams.set("limit", String(normalized.limit))

  const response = await fetch(url.toString(), { signal })
  if (!response.ok) throw new Error(`Search failed: ${response.status}`)
  const data = (await response.json()) as Partial<ProductLibrarySearchResult> & {
    results?: ImageBankRow[]
    items?: ImageBankRow[]
  }
  const items = data.items ?? data.results ?? []
  const count = typeof data.count === "number" ? data.count : items.length
  const result: ProductLibrarySearchResult = {
    items,
    results: items,
    count,
    totalApprox: typeof data.totalApprox === "number" ? data.totalApprox : count,
    nextOffset: items.length + normalized.offset < count ? normalized.offset + items.length : null,
  }
  remember(key, result)
  return result
}
