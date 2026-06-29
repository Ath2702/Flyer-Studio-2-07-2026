import { NextResponse } from "next/server"

import { MAX_BASKETS_PER_STORE, MAX_ITEMS_PER_BASKET, type BasketItemInput } from "@/lib/baskets"
import { withNoStore } from "@/lib/server/cache-control"
import { withLogging } from "@/lib/server/logger"
import { rateLimit, rateLimitResponse, readJsonWithLimit, requireAccountCapability } from "@/lib/server/request-guards"
import { getServerSupabase } from "@/lib/supabase/server"

// A full basket is ~15 small items; this comfortably bounds a legitimate payload
// while rejecting oversized abuse bodies.
const MAX_BASKET_BODY_CHARS = 256 * 1024

async function getCurrentStore({ autoCreate = false }: { autoCreate?: boolean } = {}) {
  const supabase = await getServerSupabase()
  if (!supabase) return { error: "Supabase not configured" as const, status: 500 }

  const { data: userResult } = await supabase.auth.getUser()
  const user = userResult.user
  if (!user) return { error: "Not authenticated" as const, status: 401 }

  const { data: store } = await supabase
    .from("stores")
    .select("id")
    .eq("owner_id", user.id)
    .maybeSingle()

  if (store) {
    const account = await requireAccountCapability(supabase, user.id, "canPreview", user.email)
    if (!account.ok) return { error: account.access?.message ?? "Account access restricted", status: account.response.status }
    return { supabase, store, user }
  }

  if (!autoCreate) return { error: "Store not found" as const, status: 404 }

  // Defensive: some legacy accounts have an auth user but no stores row.
  // Create a minimal store so the user isn't blocked from saving.
  const fallbackName =
    user.user_metadata?.store_name ||
    (user.email ? user.email.split("@")[0] : null) ||
    "My Store"

  const { data: created, error: createError } = await supabase
    .from("stores")
    .insert({ owner_id: user.id, name: fallbackName })
    .select("id")
    .single()

  if (createError || !created) {
    return { error: createError?.message ?? "Could not create store", status: 500 }
  }
  const account = await requireAccountCapability(supabase, user.id, "canPreview", user.email)
  if (!account.ok) return { error: account.access?.message ?? "Account access restricted", status: account.response.status }
  return { supabase, store: created, user }
}

// User-owned baskets — never cache (list + create).
async function listBaskets() {
  if (process.env.NEXT_PUBLIC_DEV_PREVIEW === "1") {
    return NextResponse.json({ baskets: [] })
  }

  const ctx = await getCurrentStore()
  if ("error" in ctx) return NextResponse.json({ error: ctx.error }, { status: ctx.status })
  const { supabase, store } = ctx

  const { data: baskets, error } = await supabase
    .from("baskets")
    .select(
      "id, store_id, name, created_at, preview_image_url, basket_items(image_url, position)"
    )
    .eq("store_id", store.id)
    .order("created_at", { ascending: false })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const summaries = (baskets ?? []).map((row: Record<string, unknown>) => {
    const items = (row as { basket_items?: Array<{ image_url: string | null; position: number }> }).basket_items ?? []
    const sorted = [...items].sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
    const item_image_urls = sorted
      .map((item) => item.image_url)
      .filter((url): url is string => Boolean(url && url.trim()))
    return {
      id: row.id as string,
      store_id: row.store_id as string,
      name: row.name as string,
      created_at: row.created_at as string,
      preview_image_url: (row.preview_image_url as string | null) ?? null,
      item_count: items.length,
      item_image_urls,
    }
  })

  return NextResponse.json({ baskets: summaries })
}

function derivePreviewImage(items: BasketItemInput[]): string | null {
  const first = items.find((item) => item.image_url && item.image_url.trim())
  return first?.image_url ?? null
}

function sanitizeItems(items: unknown): BasketItemInput[] {
  if (!Array.isArray(items)) return []
  const sanitized: BasketItemInput[] = []
  items.forEach((raw, index) => {
    if (!raw || typeof raw !== "object") return
    const item = raw as Record<string, unknown>
    const name = typeof item.product_name === "string" ? item.product_name.trim() : ""
    if (!name) return
    sanitized.push({
      position: typeof item.position === "number" ? item.position : index,
      product_name: name,
      price: typeof item.price === "number" && Number.isFinite(item.price) ? item.price : null,
      mrp: typeof item.mrp === "number" && Number.isFinite(item.mrp) ? item.mrp : null,
      unit: typeof item.unit === "string" && item.unit.trim() ? item.unit.trim() : null,
      image_url: typeof item.image_url === "string" && item.image_url.trim() ? item.image_url : null,
      image_bank_id: typeof item.image_bank_id === "string" && item.image_bank_id.trim() ? item.image_bank_id : null,
      brand: typeof item.brand === "string" && item.brand.trim() ? item.brand.trim() : null,
      category: typeof item.category === "string" && item.category.trim() ? item.category.trim() : null,
      thumb_url: typeof item.thumb_url === "string" && item.thumb_url.trim() ? item.thumb_url.trim() : null,
      source: typeof item.source === "string" && item.source.trim() ? item.source.trim() : null,
      needs_details:
        typeof item.needs_details === "boolean"
          ? item.needs_details
          : item.price == null || item.mrp == null || !item.unit,
    })
  })
  return sanitized.slice(0, MAX_ITEMS_PER_BASKET)
}

async function createBasket(request: Request) {
  const ctx = await getCurrentStore({ autoCreate: true })
  if ("error" in ctx) return NextResponse.json({ error: ctx.error }, { status: ctx.status })
  const { supabase, store } = ctx

  const [limited, parsed] = await Promise.all([
    rateLimit("baskets-create", store.id, { limit: 30, windowMs: 60_000 }),
    readJsonWithLimit<{ name?: unknown; items?: unknown }>(request, MAX_BASKET_BODY_CHARS),
  ])
  if (limited.limited) return rateLimitResponse(limited)
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: parsed.status })
  const body = parsed.data

  const name = typeof body.name === "string" ? body.name.trim() : ""
  if (!name) return NextResponse.json({ error: "Basket name is required" }, { status: 400 })

  const { count } = await supabase
    .from("baskets")
    .select("id", { count: "exact", head: true })
    .eq("store_id", store.id)

  if ((count ?? 0) >= MAX_BASKETS_PER_STORE) {
    return NextResponse.json(
      { error: `Basket limit reached (${MAX_BASKETS_PER_STORE}). Delete an old basket first.` },
      { status: 403 }
    )
  }

  const items = sanitizeItems(body.items)
  const preview_image_url = derivePreviewImage(items)

  const { data: basket, error: basketError } = await supabase
    .from("baskets")
    .insert({ store_id: store.id, name, preview_image_url })
    .select("id, store_id, name, created_at, preview_image_url")
    .single()

  if (basketError || !basket) {
    return NextResponse.json({ error: basketError?.message ?? "Failed to create basket" }, { status: 500 })
  }

  if (items.length > 0) {
    const rows = items.map((item, index) => ({
      basket_id: basket.id,
      position: index,
      product_name: item.product_name,
      price: item.price,
      mrp: item.mrp,
      unit: item.unit,
      image_url: item.image_url,
      image_bank_id: item.image_bank_id,
      brand: item.brand,
      category: item.category,
      thumb_url: item.thumb_url,
      source: item.source ?? (item.image_bank_id ? "library" : "upload"),
      needs_details: item.needs_details ?? (item.price == null || item.mrp == null || !item.unit),
    }))
    const { error: itemsError } = await supabase.from("basket_items").insert(rows)
    if (itemsError) {
      // Roll back the basket if items insert fails.
      await supabase.from("baskets").delete().eq("id", basket.id)
      return NextResponse.json({ error: itemsError.message }, { status: 500 })
    }
  }

  return NextResponse.json({ basket }, { status: 201 })
}

export const GET = withLogging(withNoStore(listBaskets))
export const POST = withLogging(withNoStore(createBasket))
