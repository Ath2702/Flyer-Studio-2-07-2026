"use client"

import { getBrowserSupabase } from "@/lib/supabase/client"
import { SUPABASE_TEMPLATES_CACHE_KEY } from "@/lib/sample-templates"
import { buildQueryCacheKey, cachedQuery, invalidateQueryCache } from "@/lib/client/query-cache"

// Raw Supabase `templates` row. Kept loose because the live table may have a
// superset/subset of columns; we read `select("*")` and normalize defensively.
export type SupabaseTemplateRow = Record<string, unknown> & { slug?: string }

let inFlight: Promise<SupabaseTemplateRow[]> | null = null
const SUPABASE_TEMPLATES_QUERY_KEY = buildQueryCacheKey({
  route: "supabase:templates",
  query: "published",
})

function cacheRows(rows: SupabaseTemplateRow[]) {
  if (typeof window === "undefined") return
  try {
    localStorage.setItem(SUPABASE_TEMPLATES_CACHE_KEY, JSON.stringify(rows))
  } catch {
    // Quota / private mode — ignore, callers fall back to local templates.
  }
}

/**
 * Load templates from Supabase, cache them in localStorage, and notify listeners
 * (the Templates browser and the editor re-read the merged catalog on this event).
 *
 * Best-effort: if Supabase is unconfigured, errors, or RLS hides every row, this
 * resolves to `[]` and the app keeps using the local sample templates.
 */
export async function fetchSupabaseTemplates(): Promise<SupabaseTemplateRow[]> {
  if (inFlight) return inFlight

  inFlight = cachedQuery(SUPABASE_TEMPLATES_QUERY_KEY, async () => {
    const supabase = getBrowserSupabase()
    if (!supabase) return []

    try {
      const { data, error } = await supabase.from("templates").select("*").order("sort_order", { ascending: true }).order("created_at", { ascending: false })
      if (error || !Array.isArray(data)) return []

      const rows = (data as SupabaseTemplateRow[]).filter((row) => {
        if (!row || typeof row.slug !== "string" || !row.slug) return false
        // Respect is_active / is_published when present; absent columns => visible.
        if (row.is_active === false) return false
        if (row.is_published === false) return false
        return true
      })

      cacheRows(rows)
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("templates-changed"))
      }
      return rows
    } catch {
      return []
    }
  }).finally(() => {
    inFlight = null
  })

  return inFlight
}

export function clearSupabaseTemplatesQueryCache(): void {
  invalidateQueryCache("supabase:templates")
  inFlight = null
}
