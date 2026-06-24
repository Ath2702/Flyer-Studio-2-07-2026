import { NextResponse } from "next/server"

import { imageBank } from "@/lib/sample-data"
import { matchImageBank } from "@/lib/matching"
import { withNoStore } from "@/lib/server/cache-control"
import { getServerSupabase } from "@/lib/supabase/server"

interface PosProduct {
  name: string
  name_mr?: string
  unit_mr?: string
  sku?: string
}

const MAX_PRODUCTS = 100
const MAX_BODY_LENGTH = 50_000
const RATE_LIMIT = 15
const RATE_WINDOW_MS = 60_000

const rateLimits = new Map<string, { count: number; resetAt: number }>()

// Local Playwright/dev convenience only. NEXT_PUBLIC_DEV_PREVIEW must never be set in production.
function isDevPreview() {
  return process.env.NEXT_PUBLIC_DEV_PREVIEW === "1"
}

function isRateLimited(key: string) {
  const now = Date.now()
  const current = rateLimits.get(key)
  if (!current || current.resetAt <= now) {
    rateLimits.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS })
    return false
  }
  if (current.count >= RATE_LIMIT) return true
  current.count += 1
  return false
}

function isValidProduct(product: unknown): product is PosProduct {
  if (!product || typeof product !== "object") return false
  const record = product as Record<string, unknown>
  const name = typeof record.name === "string" ? record.name.trim() : ""
  if (!name || name.length > 160) return false
  if (record.name_mr !== undefined && typeof record.name_mr !== "string") return false
  if (typeof record.name_mr === "string" && record.name_mr.length > 160) return false
  if (record.unit_mr !== undefined && typeof record.unit_mr !== "string") return false
  if (typeof record.unit_mr === "string" && record.unit_mr.length > 80) return false
  if (record.sku !== undefined && typeof record.sku !== "string") return false
  if (typeof record.sku === "string" && record.sku.length > 120) return false
  return true
}

async function readPayload(request: Request) {
  const text = await request.text()
  if (text.length > MAX_BODY_LENGTH) {
    return { error: "Request body too large" as const, status: 413 as const }
  }

  let body: { store_id?: unknown; products?: unknown }
  try {
    body = JSON.parse(text) as { store_id?: unknown; products?: unknown }
  } catch {
    return { error: "Invalid JSON body" as const, status: 400 as const }
  }

  const products = body.products
  if (!Array.isArray(products) || products.some((product) => !isValidProduct(product))) {
    return { error: "Invalid products payload" as const, status: 400 as const }
  }
  if (products.length > MAX_PRODUCTS) {
    return { error: "Too many products" as const, status: 413 as const }
  }

  const storeId = typeof body.store_id === "string" && body.store_id.trim() ? body.store_id.trim() : null
  return { storeId, products: products as PosProduct[] }
}

async function authenticate() {
  if (isDevPreview()) return { dev: true as const, rateKey: "dev" }
  const supabase = await getServerSupabase()
  if (!supabase) return { error: "Supabase not configured" as const, status: 500 as const }

  const { data: userResult } = await supabase.auth.getUser()
  const user = userResult.user
  if (!user) return { error: "Not authenticated" as const, status: 401 as const }

  return { dev: false as const, supabase, userId: user.id, rateKey: user.id }
}

async function verifyStoreOwnership(auth: Awaited<ReturnType<typeof authenticate>>, storeId: string | null) {
  if ("error" in auth) return null
  if (auth.dev) return null
  if (!storeId) return { error: "store_id is required" as const, status: 400 as const }

  const { data: store, error } = await auth.supabase
    .from("stores")
    .select("id, owner_id")
    .eq("id", storeId)
    .eq("owner_id", auth.userId)
    .maybeSingle()

  if (error) return { error: error.message, status: 500 as const }
  if (!store) return { error: "Forbidden" as const, status: 403 as const }
  const ownerId = (store as { owner_id?: string }).owner_id
  if (ownerId !== auth.userId) return { error: "Forbidden" as const, status: 403 as const }

  return null
}

// POS integration endpoint (per-store, token/auth scoped) — never cache.
async function ingestPosProducts(request: Request) {
  const auth = await authenticate()
  if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const payload = await readPayload(request)
  if ("error" in payload) return NextResponse.json({ error: payload.error }, { status: payload.status })

  const ownership = await verifyStoreOwnership(auth, payload.storeId)
  if (ownership) return NextResponse.json({ error: ownership.error }, { status: ownership.status })

  if (isRateLimited(auth.rateKey)) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 })
  }

  const matches = matchImageBank(payload.products, imageBank)
  const matched = matches.filter((match) => match.image_url).length
  return NextResponse.json({
    accepted_fields: ["name", "name_mr", "unit_mr", "sku"],
    inserted: payload.products.length,
    updated: 0,
    matched,
    needs_review: payload.products.length - matched
  })
}

export const POST = withNoStore(ingestPosProducts)
