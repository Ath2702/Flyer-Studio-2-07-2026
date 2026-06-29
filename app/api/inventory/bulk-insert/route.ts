import { NextResponse } from "next/server"
import { imageBank } from "@/lib/sample-data"
import { matchImageBank } from "@/lib/matching"
import { withNoStore } from "@/lib/server/cache-control"
import { withLogging } from "@/lib/server/logger"
import {
  getClientIp,
  isDevPreview,
  rateLimit,
  rateLimitResponse,
  readJsonWithLimit,
  requireAccountCapability,
} from "@/lib/server/request-guards"
import { getServerSupabase } from "@/lib/supabase/server"

type BulkInsertProduct = {
  name: string
  sku?: string
  sale_price?: number
  regular_price?: number
  unit?: string
  category?: string
}

// Bulk product import + image matching. Matching is in-memory (no paid call), but
// the route must still require authentication outside dev preview so an anonymous
// caller can't spam it, and store writes only happen for a store the caller owns.
const MAX_PRODUCTS = 2000
const MAX_BODY_CHARS = 1024 * 1024 // 1 MB

// Writes user-owned products to a caller-owned store — never cache.
async function bulkInsertInventory(request: Request) {
  const parsed = await readJsonWithLimit<{ store_id?: string; products?: BulkInsertProduct[] }>(
    request,
    MAX_BODY_CHARS
  )
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: parsed.status })

  const body = parsed.data
  const allProducts = Array.isArray(body.products) ? body.products : []
  const products = allProducts.slice(0, MAX_PRODUCTS)
  const storeId = typeof body.store_id === "string" && body.store_id.trim() ? body.store_id.trim() : undefined

  // Authenticate (and rate-limit) outside dev preview before doing any work.
  let rateKey = getClientIp(request)
  let supabase: NonNullable<Awaited<ReturnType<typeof getServerSupabase>>> | null = null
  let userId: string | null = null

  if (!isDevPreview()) {
    supabase = await getServerSupabase()
    if (!supabase) return NextResponse.json({ error: "Supabase not configured" }, { status: 500 })
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 })
    const account = await requireAccountCapability(supabase, user.id, "canUseEditor", user.email)
    if (!account.ok) return account.response
    userId = user.id
    rateKey = user.id
  }

  const limited = await rateLimit("inventory-bulk-insert", rateKey, { limit: 20, windowMs: 60_000 })
  if (limited.limited) return rateLimitResponse(limited)

  const matches = matchImageBank(products, imageBank)
  const matched = matches.filter((match) => match.image_url).length

  // Persist only when a store id is supplied AND owned by the caller.
  if (storeId && supabase && userId) {
    const { data: store, error: storeError } = await supabase
      .from("stores")
      .select("id")
      .eq("id", storeId)
      .eq("owner_id", userId)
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

export const POST = withLogging(withNoStore(bulkInsertInventory))
