import { NextResponse } from "next/server"
import { imageBank } from "@/lib/sample-data"
import { matchImageBank } from "@/lib/matching"

export async function POST(request: Request) {
  const body = (await request.json()) as { products?: Array<{ name: string; sku?: string }> }
  const products = body.products ?? []
  const matches = matchImageBank(products, imageBank)
  const matched = matches.filter((match) => match.image_url).length
  return NextResponse.json({
    inserted: products.length,
    image_matched: matched,
    needing_review: products.length - matched,
    matches
  })
}
