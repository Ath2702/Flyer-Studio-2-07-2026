import { NextResponse } from "next/server"
import { imageBank } from "@/lib/sample-data"
import { matchImageBank } from "@/lib/matching"
import { getServerSupabase } from "@/lib/supabase/server"

type BulkInsertProduct = {
  name: string
  sku?: string
  sale_price?: number
  regular_price?: number
  unit?: string
  category?: string
}

export async function POST(request: Request) {
  const body = (await request.json()) as { store_id?: string; products?: BulkInsertProduct[] }
  const products = body.products ?? []
  const matches = matchImageBank(products, imageBank)
  const matched = matches.filter((match) => match.image_url).length
  const storeId = body.store_id

  if (storeId) {
    const supabase = await getServerSupabase()

    if (!supabase) {
      return NextResponse.json({ error: "Supabase not configured" }, { status: 500 })
    }

    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 })
    }

    const { data: store, error: storeError } = await supabase
      .from("stores")
      .select("id")
      .eq("id", storeId)
      .eq("owner_id", user.id)
      .maybeSingle()

    if (storeError) {
      return NextResponse.json({ error: storeError.message }, { status: 500 })
    }

    if (!store) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const rows = products.map((product, index) => ({
      store_id: storeId,
      name: product.name,
      sku: product.sku ?? null,
      sale_price: product.sale_price ?? 0,
      regular_price: product.regular_price ?? null,
      unit: product.unit ?? null,
      category: product.category ?? null,
      image_url: matches[index]?.image_url ?? null,
      image_source: matches[index]?.image_url ? "bank" : null,
    }))

    const { error: upsertError } = await supabase
      .from("products")
      .upsert(rows, { onConflict: "store_id,sku" })

    if (upsertError) {
      return NextResponse.json({ error: upsertError.message }, { status: 500 })
    }
  }

  return NextResponse.json({
    inserted: products.length,
    image_matched: matched,
    needing_review: products.length - matched,
    matches,
  })
}
