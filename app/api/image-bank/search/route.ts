import { NextResponse } from "next/server"

import { getServerSupabase } from "@/lib/supabase/server"

const DEFAULT_LIMIT = 60
const MAX_LIMIT = 200

export async function GET(request: Request) {
  const supabase = getServerSupabase()
  if (!supabase) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 500 })
  }

  const url = new URL(request.url)
  const rawQuery = url.searchParams.get("q")?.trim() ?? ""
  const category = url.searchParams.get("category")?.trim() ?? ""
  const brand = url.searchParams.get("brand")?.trim() ?? ""
  const limitParam = Number(url.searchParams.get("limit") ?? String(DEFAULT_LIMIT))
  const limit = Number.isFinite(limitParam) ? Math.min(Math.max(1, Math.floor(limitParam)), MAX_LIMIT) : DEFAULT_LIMIT
  const offsetParam = Number(url.searchParams.get("offset") ?? "0")
  const offset = Number.isFinite(offsetParam) && offsetParam > 0 ? Math.floor(offsetParam) : 0

  let query = supabase
    .from("image_bank")
    .select("id, canonical_name, display_name, brand, category, image_url, variants", { count: "exact" })
    .order("display_name", { ascending: true })
    .range(offset, offset + limit - 1)

  if (category) query = query.eq("category", category)
  if (brand) query = query.eq("brand", brand)

  if (rawQuery) {
    // Tokenize on any non-alphanumeric char so "parle g", "parle-g", and "parle.g"
    // all produce ["parle", "g"]. Each token must match display_name OR
    // canonical_name OR brand OR category OR an exact alias entry (AND across
    // tokens) so word order and special characters don't matter.
    const tokens = rawQuery
      .toLowerCase()
      .split(/[^a-z0-9]+/i)
      .filter((token) => token.length > 0)

    for (const token of tokens) {
      const safe = token.replace(/[%_,]/g, (m) => `\\${m}`)
      const pattern = `%${safe}%`
      query = query.or(
        [
          `display_name.ilike.${pattern}`,
          `canonical_name.ilike.${pattern}`,
          `brand.ilike.${pattern}`,
          `category.ilike.${pattern}`,
          `aliases.cs.{${token}}`,
        ].join(",")
      )
    }
  }

  const { data, count, error } = await query
  if (error) {
    // PostgREST returns "range not satisfiable" when offset passes the last
    // row (e.g. Load More raced a narrower filter) — treat as an empty page.
    if (error.code === "PGRST103") {
      return NextResponse.json({ results: [], count: 0, offset, limit })
    }
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({
    results: data ?? [],
    count: count ?? data?.length ?? 0,
    offset,
    limit,
  })
}
