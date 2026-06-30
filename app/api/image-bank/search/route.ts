import { NextResponse } from "next/server"

import { resolveImageBankThumbnailUrl } from "@/lib/image-bank-thumbnails"
import { publicShortCacheHeaders, withNoStore } from "@/lib/server/cache-control"
import { withLogging } from "@/lib/server/logger"
import { getClientIp, rateLimit, rateLimitResponse } from "@/lib/server/request-guards"
import { getServerSupabase } from "@/lib/supabase/server"

const DEFAULT_LIMIT = 48
const MAX_LIMIT = 60
const SORT_MODES = new Set(["branded_first", "popular", "newest", "name_az"])
const SOURCE_FILTERS = new Set(["upload"])

type RpcImageBankRow = {
  id: string
  created_at?: string | null
  canonical_name?: string | null
  display_name?: string | null
  brand?: string | null
  category?: string | null
  subcategory?: string | null
  pack_size?: string | null
  image_url?: string | null
  thumb_url?: string | null
  aliases?: string[] | null
  variants?: { price?: number | null; mrp?: number | null; source?: string | null } | null
  quality_score?: number | null
  source?: string | null
  needs_details?: boolean | null
  popularity_score?: number | null
  total_count?: number | string | null
}

function clean(value: string | null) {
  return value?.trim() ?? ""
}

function normalizeSource(value: string | null) {
  const source = clean(value).toLowerCase()
  if (!source || source === "all" || source === "system" || source === "popular") return ""
  if (SOURCE_FILTERS.has(source)) return source
  return ""
}

// Phase-1 cache stance: NO-STORE. This looks public, but the `source=upload`
// filter can surface user-contributed rows and it runs on the cookie-bound
// Supabase client, so cross-user leakage cannot be ruled out yet. Revisit for a
// public short cache only after proving it returns system rows exclusively.
async function searchImageBank(request: Request) {
  // Public/intended read, but it hits a relatively expensive RPC — cap per IP.
  const url = new URL(request.url)
  const rawQuery = clean(url.searchParams.get("q"))
  const q = rawQuery.length >= 2 ? rawQuery : ""
  const category = clean(url.searchParams.get("category"))
  const brand = clean(url.searchParams.get("brand"))
  const source = normalizeSource(url.searchParams.get("source"))
  const requestedSort = clean(url.searchParams.get("sort")) || "branded_first"
  const sort = SORT_MODES.has(requestedSort) ? requestedSort : "branded_first"
  const limitParam = Number(url.searchParams.get("limit") ?? String(DEFAULT_LIMIT))
  const limit = Number.isFinite(limitParam) ? Math.min(Math.max(1, Math.floor(limitParam)), MAX_LIMIT) : DEFAULT_LIMIT
  const offsetParam = Number(url.searchParams.get("offset") ?? "0")
  const offset = Number.isFinite(offsetParam) && offsetParam > 0 ? Math.floor(offsetParam) : 0

  const [limit429, supabase] = await Promise.all([
    rateLimit("image-bank-search", getClientIp(request), { limit: 120, windowMs: 60_000 }),
    getServerSupabase(),
  ])
  if (limit429.limited) return rateLimitResponse(limit429)
  if (!supabase) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 500 })
  }

  const { data, error } = await supabase.rpc("search_product_images", {
    q: q || null,
    filter_category: category || null,
    filter_brand: brand || null,
    filter_source: source || null,
    sort_mode: sort,
    page_limit: limit,
    page_offset: offset,
  })

  if (error) {
    const diagnostic = {
      message: error.message,
      code: "code" in error ? error.code ?? null : null,
      details: "details" in error ? error.details ?? null : null,
      hint: "hint" in error ? error.hint ?? null : null,
    }
    if (process.env.NODE_ENV !== "production") {
      console.error("[image-bank/search] RPC failed", diagnostic)
    }
    return NextResponse.json(
      {
        error: "Image bank search failed",
        message: diagnostic.message,
        code: diagnostic.code,
        details: diagnostic.details,
        hint: diagnostic.hint,
      },
      { status: 500 }
    )
  }

  const rows = ((data ?? []) as RpcImageBankRow[]).map((row) => ({
    id: row.id,
    created_at: row.created_at ?? null,
    canonical_name: row.canonical_name ?? row.display_name ?? "",
    display_name: row.display_name ?? row.canonical_name ?? "",
    brand: row.brand ?? null,
    category: row.category ?? null,
    subcategory: row.subcategory ?? null,
    pack_size: row.pack_size ?? null,
    image_url: row.image_url ?? "",
    thumb_url: resolveImageBankThumbnailUrl(row.thumb_url, row.image_url),
    aliases: row.aliases ?? [],
    variants: row.variants ?? null,
    quality_score: row.quality_score ?? 0,
    source: row.source ?? "system",
    needs_details: row.needs_details ?? false,
    popularity_score: row.popularity_score ?? 0,
  }))
  const firstTotal = (data?.[0] as RpcImageBankRow | undefined)?.total_count
  const count =
    typeof firstTotal === "number"
      ? firstTotal
      : typeof firstTotal === "string"
        ? Number(firstTotal)
        : rows.length
  const safeCount = Number.isFinite(count) ? Number(count) : rows.length

  const response = NextResponse.json({
    results: rows,
    items: rows,
    count: safeCount,
    totalApprox: safeCount,
    nextOffset: rows.length + offset < safeCount ? offset + rows.length : null,
    offset,
    limit,
  })
  for (const [k, v] of Object.entries(publicShortCacheHeaders({ maxAge: 60, sMaxAge: 300, staleWhileRevalidate: 600 }))) {
    response.headers.set(k, v)
  }
  return response
}

export const GET = withLogging(searchImageBank)
