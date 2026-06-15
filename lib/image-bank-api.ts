export interface ImageBankRow {
  id: string
  created_at?: string | null
  canonical_name: string
  display_name: string
  brand: string | null
  category: string | null
  image_url: string
  aliases?: string[] | null
  variants: { price?: number | null; mrp?: number | null; source?: string | null } | null
}

export interface ProductPick {
  id: string
  display_name: string
  image_url: string
  price: number | null
  mrp: number | null
}

export interface ImageBankSearchParams {
  q?: string
  category?: string
  brand?: string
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

export const IMAGE_BANK_PAGE_SIZE = 60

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
    price,
    mrp,
  }
}

export async function searchImageBank(
  params: string | ImageBankSearchParams,
  signal?: AbortSignal
): Promise<ImageBankSearchResult> {
  const { q = "", category = "", brand = "", offset = 0, limit = IMAGE_BANK_PAGE_SIZE } =
    typeof params === "string" ? { q: params } : params

  const url = new URL("/api/image-bank/search", window.location.origin)
  if (q.trim()) url.searchParams.set("q", q.trim())
  if (category.trim()) url.searchParams.set("category", category.trim())
  if (brand.trim()) url.searchParams.set("brand", brand.trim())
  if (offset > 0) url.searchParams.set("offset", String(offset))
  url.searchParams.set("limit", String(limit))

  const response = await fetch(url.toString(), { signal })
  if (!response.ok) throw new Error(`Search failed: ${response.status}`)
  return response.json()
}

export async function fetchImageBankFacets(signal?: AbortSignal): Promise<ImageBankFacets> {
  const response = await fetch("/api/image-bank/facets", { signal })
  if (!response.ok) throw new Error(`Facets failed: ${response.status}`)
  return response.json()
}

export async function fetchMyLibraryImageBank(): Promise<{ results: ImageBankRow[]; count: number }> {
  const response = await fetch("/api/image-bank/library")
  if (!response.ok) throw new Error(`Library failed: ${response.status}`)
  return response.json()
}
