import { NextResponse } from "next/server"

import { getServerSupabase } from "@/lib/supabase/server"

// Distinct categories/brands plus the total row count, read from the full
// image_bank table so filter dropdowns never depend on which page is loaded.
export async function GET() {
  const supabase = await getServerSupabase()
  if (!supabase) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 500 })
  }

  // Only build filter options from active rows. Falls back to the legacy
  // (no is_active column) query when the v2 migration hasn't run yet.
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

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  const categories = new Set<string>()
  const brands = new Set<string>()
  for (const row of data ?? []) {
    if (row.category?.trim()) categories.add(row.category.trim())
    if (row.brand?.trim()) brands.add(row.brand.trim())
  }

  return NextResponse.json({
    categories: Array.from(categories).sort((a, b) => a.localeCompare(b)),
    brands: Array.from(brands).sort((a, b) => a.localeCompare(b)),
    total: count ?? data?.length ?? 0,
  })
}
