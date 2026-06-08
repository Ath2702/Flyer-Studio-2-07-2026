import { NextResponse } from "next/server"
import { imageBank } from "@/lib/sample-data"
import { matchImageBank } from "@/lib/matching"

interface PosProduct {
  name: string
  name_mr?: string
  unit_mr?: string
  sku?: string
}

export async function POST(request: Request) {
  const authorization = request.headers.get("authorization")
  if (!authorization?.startsWith("Bearer ")) {
    return NextResponse.json({ error: "Missing Bearer token" }, { status: 401 })
  }

  const body = (await request.json()) as { products?: PosProduct[] }
  const products = body.products ?? []

  if (!Array.isArray(products) || products.some((product) => typeof product.name !== "string" || (product.name_mr && typeof product.name_mr !== "string") || (product.unit_mr && typeof product.unit_mr !== "string"))) {
    return NextResponse.json({ error: "Invalid products payload" }, { status: 400 })
  }

  const matches = matchImageBank(products, imageBank)
  const matched = matches.filter((match) => match.image_url).length
  return NextResponse.json({
    accepted_fields: ["name", "name_mr", "unit_mr", "sku"],
    inserted: products.length,
    updated: 0,
    matched,
    needs_review: products.length - matched
  })
}
