import { NextResponse } from "next/server"

import { publicShortCacheHeaders, withNoStore } from "@/lib/server/cache-control"
import { withLogging } from "@/lib/server/logger"
import { getClientIp, rateLimit, rateLimitResponse } from "@/lib/server/request-guards"
import { getServerSupabase } from "@/lib/supabase/server"

type FacetEntry = { value: string | null; count: number | string | null }
type FacetsRpcRow = {
  categories?: FacetEntry[] | null
  brands?: FacetEntry[] | null
  total?: number | string | null
}

function toSortedValues(entries: FacetEntry[] | null | undefined): string[] {
  const set = new Set<string>()
  for (const entry of entries ?? []) {
    const value = entry?.value?.trim()
    if (value) set.add(value)
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b))
}

function withFacetCache<T extends Response>(response: T): T {
  for (const [k, v] of Object.entries(publicShortCacheHeaders({ maxAge: 60, sMaxAge: 300, staleWhileRevalidate: 600 }))) {
    response.headers.set(k, v)
  }
  return response
}

// Legacy fallback: aggregate distinct category/brand in route code from a bounded
// read. Only used when the image_bank_facets() RPC is not yet present on the DB.
async function legacyFacets(
  supabase: NonNullable<Awaited<ReturnType<typeof getServerSupabase>>>
) {
  let { data, count, error } = await supabase
    .from("image_bank")
    .select("category, brand", { count: "exact" })
    .eq("is_active", true)
    .limit(10000)

  if (error && /column .*does not exist|42703|PGRST204|is_active/i.test(`${error.message} ${error.code ?? ""}`)) {
    ;({ data, count, error } = await supabase
      .from("image_bank")
      .select("category, brand", { count: "exact" })
      .limit(10000))
  }

  if (error) return { error: error.message }

  const categories = new Set<string>()
  const brands = new Set<string>()
  for (const row of data ?? []) {
    if (row.category?.trim()) categories.add(row.category.trim())
    if (row.brand?.trim()) brands.add(row.brand.trim())
  }

  return {
    categories: Array.from(categories).sort((a, b) => a.localeCompare(b)),
    brands: Array.from(brands).sort((a, b) => a.localeCompare(b)),
    total: count ?? data?.length ?? 0,
  }
}

// Distinct categories/brands plus the total active row count. Computed in SQL via
// image_bank_facets() so the filter dropdowns never stream the whole table into
// the Next.js process. Falls back to a bounded route-side aggregate when the RPC
// has not been deployed yet.
// Phase-1 cache stance: NO-STORE. Aggregates over `image_bank`, which can include
// user-contributed `source=upload` rows, so brand/category facets are not provably
// system-only. Candidate for a public short cache in a later phase once proven.
async function getImageBankFacets(request: Request) {
  const limit429 = await rateLimit("image-bank-facets", getClientIp(request), { limit: 300, windowMs: 60_000 })
  if (limit429.limited) return rateLimitResponse(limit429)

  const supabase = await getServerSupabase()
  if (!supabase) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 500 })
  }

  const { data, error } = await supabase.rpc("image_bank_facets")

  if (!error) {
    const row = (Array.isArray(data) ? data[0] : data) as FacetsRpcRow | undefined
    const totalRaw = row?.total
    const total =
      typeof totalRaw === "number" ? totalRaw : typeof totalRaw === "string" ? Number(totalRaw) : 0
    return withFacetCache(NextResponse.json({
      categories: toSortedValues(row?.categories),
      brands: toSortedValues(row?.brands),
      total: Number.isFinite(total) ? total : 0,
    }))
  }

  // RPC missing (not migrated yet) → bounded legacy aggregation.
  const fallback = await legacyFacets(supabase)
  if ("error" in fallback) {
    return NextResponse.json({ error: fallback.error }, { status: 500 })
  }
  return withFacetCache(NextResponse.json(fallback))
}

export const GET = withLogging(getImageBankFacets)
