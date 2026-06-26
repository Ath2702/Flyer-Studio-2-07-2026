import { searchProductLibrary, type ProductLibrarySort, type ProductLibrarySource } from "@/lib/product-library-search"
import { buildQueryCacheKey, cachedQuery } from "@/lib/client/query-cache"

export interface ImageBankRow {
  id: string
  created_at?: string | null
  canonical_name: string
  display_name: string
  brand: string | null
  category: string | null
  subcategory?: string | null
  pack_size?: string | null
  image_url: string
  thumb_url?: string | null
  aliases?: string[] | null
  quality_score?: number | null
  search_text?: string | null
  source?: string | null
  needs_details?: boolean | null
  popularity_score?: number | null
  variants: { price?: number | null; mrp?: number | null; source?: string | null } | null
}

export interface ProductPick {
  id: string
  display_name: string
  image_url: string
  thumb_url?: string | null
  price: number | null
  mrp: number | null
}

export interface ImageBankSearchParams {
  q?: string
  category?: string
  brand?: string
  source?: ProductLibrarySource | string
  sort?: ProductLibrarySort | string
  offset?: number
  limit?: number
}

export interface ImageBankSearchResult {
  results: ImageBankRow[]
  count: number
}

export interface ImageBankFacets {
  categories: string[]
  brands: string[]
  total: number
}

export const IMAGE_BANK_PAGE_SIZE = 48
export const IMAGE_BANK_COMPACT_PAGE_SIZE = 60

// Slugs that need an ampersand or other special casing; everything else falls
// back to generic Title Case ("soft-drinks" → "Soft Drinks").
const CATEGORY_LABELS: Record<string, string> = {
  "tea-coffee": "Tea & Coffee",
  "oil-ghee": "Oil & Ghee",
  "dals-pulses": "Dals & Pulses",
  "atta-flour": "Atta & Flour",
  "masala-spices": "Masala & Spices",
  "rice-grains": "Rice & Grains",
  "biscuits-cookies": "Biscuits & Cookies",
  "noodles-pasta": "Noodles & Pasta",
  "sauces-spreads": "Sauces & Spreads",
}

export function categoryLabel(slug: string | null | undefined) {
  if (!slug?.trim()) return "Uncategorized"
  const key = slug.trim().toLowerCase()
  if (CATEGORY_LABELS[key]) return CATEGORY_LABELS[key]
  return key
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(" ")
}

export function toProductPick(row: ImageBankRow): ProductPick {
  const price = typeof row.variants?.price === "number" ? row.variants.price : null
  const mrp = typeof row.variants?.mrp === "number" ? row.variants.mrp : null
  return {
    id: row.id,
    display_name: row.display_name,
    image_url: row.image_url,
    thumb_url: row.thumb_url ?? null,
    price,
    mrp,
  }
}

export function imageBankDisplayUrl(row: Pick<ImageBankRow, "image_url" | "thumb_url">): string {
  return row.thumb_url?.trim() || row.image_url
}

export function productPickDisplayUrl(pick: Pick<ProductPick, "image_url" | "thumb_url">): string {
  return pick.thumb_url?.trim() || pick.image_url
}

export async function searchImageBank(
  params: string | ImageBankSearchParams,
  signal?: AbortSignal
): Promise<ImageBankSearchResult> {
  const { q = "", category = "", brand = "", source = "system", sort = "branded_first", offset = 0, limit = IMAGE_BANK_PAGE_SIZE } =
    typeof params === "string" ? { q: params } : params

  const result = await searchProductLibrary({ query: q, category, brand, source, sort, offset, limit }, signal)
  return { results: result.items, count: result.count }
}

export async function fetchImageBankFacets(signal?: AbortSignal): Promise<ImageBankFacets> {
  return cachedQuery(buildQueryCacheKey({ route: "/api/image-bank/facets" }), async () => {
    const response = await fetch("/api/image-bank/facets", { signal })
    if (!response.ok) throw new Error(`Facets failed: ${response.status}`)
    return response.json()
  })
}

export async function fetchMyLibraryImageBank(signal?: AbortSignal): Promise<{ results: ImageBankRow[]; count: number }> {
  return cachedQuery(buildQueryCacheKey({ route: "/api/image-bank/library", storeId: "current" }), async () => {
    const response = await fetch("/api/image-bank/library", { signal })
    if (!response.ok) throw new Error(`Library failed: ${response.status}`)
    return response.json()
  })
}
