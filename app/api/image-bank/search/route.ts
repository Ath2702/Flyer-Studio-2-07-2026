import { NextResponse } from "next/server"

import { getExpandedImageBankQueryTerms, normalizeImageBankQuery, searchImageBankItems } from "@/lib/image-bank-search"
import { sortImageBankResults } from "@/lib/image-bank-priority"
import { getServerSupabase } from "@/lib/supabase/server"

const DEFAULT_LIMIT = 60
const MAX_LIMIT = 200
const MAX_SEARCH_CANDIDATES = 3000

export async function GET(request: Request) {
  const supabase = await getServerSupabase()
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
    .select("id, created_at, canonical_name, display_name, brand, category, image_url, aliases, variants")
    .order("display_name", { ascending: true })

  if (category) query = query.eq("category", category)
  if (brand) query = query.eq("brand", brand)

  if (rawQuery) {
    // Tokenize on any non-alphanumeric char so "parle g", "parle-g", and "parle.g"
    // all produce ["parle", "g"]. Each token must match display_name OR
    // canonical_name OR brand OR category OR an exact alias entry (AND across
    // tokens) so word order and special characters don't matter.
    const tokenGroups = normalizeImageBankQuery(rawQuery)
      .split(" ")
      .filter((token) => token.length > 0)
      .map((token) =>
        getExpandedImageBankQueryTerms(token)
          .flatMap((term) => normalizeImageBankQuery(term).split(" "))
          .filter((entry) => entry.length > 0)
          .filter((entry, index, list) => list.indexOf(entry) === index)
      )

    for (const tokens of tokenGroups) {
      query = query.or(
        tokens
          .flatMap((token) => {
            const safe = token.replace(/[%_,]/g, (m) => `\\${m}`)
            const pattern = `%${safe}%`
            return [
              `display_name.ilike.${pattern}`,
              `canonical_name.ilike.${pattern}`,
              `brand.ilike.${pattern}`,
              `category.ilike.${pattern}`,
              `aliases.cs.{${token}}`,
            ]
          })
          .join(",")
      )
    }
  }

  query = query.limit(MAX_SEARCH_CANDIDATES)

  const { data, error } = await query
  if (error) {
    // PostgREST returns "range not satisfiable" when offset passes the last
    // row (e.g. Load More raced a narrower filter) — treat as an empty page.
    if (error.code === "PGRST103") {
      return NextResponse.json({ results: [], count: 0, offset, limit })
    }
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  // Rank/sort once over the fetched candidates, then paginate in memory. `count` is the number
  // of ranked matches (what the client paginates over) — so we no longer need a separate
  // `count: "exact"` DB scan on every search, which is wasted work at scale.
  const rows = (data ?? []).map((row: Record<string, unknown>) => ({ ...row, source: "system" as const }))
  const ranked = rawQuery
    ? searchImageBankItems(rows, { query: rawQuery, category, brand, source: "system", brandPriority: "branded-first" })
    : sortImageBankResults(rows, "", { category, brand, source: "system", brandPriority: "branded-first" })

  return NextResponse.json({
    results: ranked.slice(offset, offset + limit),
    count: ranked.length,
    offset,
    limit,
  })
}
