import { NextResponse } from "next/server"

import { MAX_ITEMS_PER_BASKET, type BasketItemInput } from "@/lib/baskets"
import { withNoStore } from "@/lib/server/cache-control"
import { withLogging } from "@/lib/server/logger"
import { rateLimit, rateLimitResponse, readJsonWithLimit, requireAccountCapability } from "@/lib/server/request-guards"
import { getServerSupabase } from "@/lib/supabase/server"

const MAX_BASKET_BODY_CHARS = 256 * 1024

async function getOwnedBasket(id: string) {
  const supabase = await getServerSupabase()
  if (!supabase) return { error: "Supabase not configured" as const, status: 500 }

  const { data: userResult } = await supabase.auth.getUser()
  const user = userResult.user
  if (!user) return { error: "Not authenticated" as const, status: 401 }

  const { data: basket } = await supabase
    .from("baskets")
    .select("id, store_id, name, created_at, preview_image_url, stores!inner(owner_id)")
    .eq("id", id)
    .maybeSingle()

  if (!basket) return { error: "Basket not found" as const, status: 404 }

  const ownerId = (basket as { stores?: { owner_id?: string } }).stores?.owner_id
  if (ownerId !== user.id) return { error: "Forbidden" as const, status: 403 }

  const account = await requireAccountCapability(supabase, user.id, "canPreview", user.email)
  if (!account.ok) return { error: account.access?.message ?? "Account access restricted", status: account.response.status }

  return {
    supabase,
    basket: {
      id: basket.id as string,
      store_id: basket.store_id as string,
      name: basket.name as string,
      created_at: basket.created_at as string,
      preview_image_url: (basket.preview_image_url as string | null) ?? null,
    },
  }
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

// User-owned basket — never cache (read / update / delete).
async function getBasket(_request: Request, props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params
  const ctx = await getOwnedBasket(id)
  if ("error" in ctx) return NextResponse.json({ error: ctx.error }, { status: ctx.status })
  const { supabase, basket } = ctx

  const { data: items, error } = await supabase
    .from("basket_items")
    .select("id, basket_id, position, product_name, price, mrp, unit, image_url, image_bank_id, brand, category, thumb_url, source, needs_details")
    .eq("basket_id", basket.id)
    .order("position", { ascending: true })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ basket: { ...basket, items: items ?? [] } })
}

async function updateBasket(request: Request, props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params
  const ctx = await getOwnedBasket(id)
  if ("error" in ctx) return NextResponse.json({ error: ctx.error }, { status: ctx.status })
  const { supabase, basket } = ctx

  const limited = await rateLimit("baskets-update", basket.store_id, { limit: 60, windowMs: 60_000 })
  if (limited.limited) return rateLimitResponse(limited)

  const parsed = await readJsonWithLimit<{ name?: unknown; items?: unknown }>(request, MAX_BASKET_BODY_CHARS)
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: parsed.status })
  const body = parsed.data

  const patch: { name?: string } = {}
  if (typeof body.name === "string") {
    const name = body.name.trim()
    if (!name) return NextResponse.json({ error: "Basket name is required" }, { status: 400 })
    patch.name = name
  }

  if (patch.name) {
    const { error: updateError } = await supabase.from("baskets").update(patch).eq("id", basket.id)
    if (updateError) return NextResponse.json({ error: updateError.message }, { status: 500 })
  }

  if (body.items !== undefined) {
    const items = sanitizeItems(body.items)
    const { error: deleteError } = await supabase.from("basket_items").delete().eq("basket_id", basket.id)
    if (deleteError) return NextResponse.json({ error: deleteError.message }, { status: 500 })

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
      const { error: insertError } = await supabase.from("basket_items").insert(rows)
      if (insertError) return NextResponse.json({ error: insertError.message }, { status: 500 })
    }

    const preview = items.find((item) => item.image_url && item.image_url.trim())?.image_url ?? null
    const { error: previewError } = await supabase
      .from("baskets")
      .update({ preview_image_url: preview })
      .eq("id", basket.id)
    if (previewError) return NextResponse.json({ error: previewError.message }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}

async function deleteBasket(_request: Request, props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params
  const ctx = await getOwnedBasket(id)
  if ("error" in ctx) return NextResponse.json({ error: ctx.error }, { status: ctx.status })
  const { supabase, basket } = ctx

  const limited = await rateLimit("baskets-delete", basket.store_id, { limit: 60, windowMs: 60_000 })
  if (limited.limited) return rateLimitResponse(limited)

  const { error } = await supabase.from("baskets").delete().eq("id", basket.id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ ok: true })
}

export const GET = withLogging(withNoStore(getBasket))
export const PUT = withLogging(withNoStore(updateBasket))
export const DELETE = withLogging(withNoStore(deleteBasket))
