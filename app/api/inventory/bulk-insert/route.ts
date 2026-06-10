import { NextResponse } from "next/server"
import { createClient } from "@supabase/supabase-js"
import { imageBank } from "@/lib/sample-data"
import { matchImageBank } from "@/lib/matching"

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
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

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

    await supabase.from("products").upsert(rows, { onConflict: "store_id,sku" })
  }

  return NextResponse.json({
    inserted: products.length,
    image_matched: matched,
    needing_review: products.length - matched,
    matches,
  })
}
