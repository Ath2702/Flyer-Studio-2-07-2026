import { NextResponse } from "next/server"

import { MAX_ITEMS_PER_BASKET } from "@/lib/baskets"
import { prepareBasketItemBatchRows, type BasketItemBatchInput } from "@/lib/basket-item-batch"
import { withNoStore } from "@/lib/server/cache-control"
import { withLogging } from "@/lib/server/logger"
import { rateLimit, rateLimitResponse, readJsonWithLimit, requireAccountCapability } from "@/lib/server/request-guards"
import { getServerSupabase } from "@/lib/supabase/server"

const MAX_ITEMS_BODY_CHARS = 256 * 1024

async function getOwnedBasket(id: string) {
  const supabase = await getServerSupabase()
  if (!supabase) return { error: "Supabase not configured" as const, status: 500 }

  const { data: userResult } = await supabase.auth.getUser()
  const user = userResult.user
  if (!user) return { error: "Not authenticated" as const, status: 401 }

  const { data: basket } = await supabase
    .from("baskets")
    .select("id, store_id, name, stores!inner(owner_id)")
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
    },
  }
}

function cleanText(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null
}

function cleanNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : null
}

function toBatchInput(raw: unknown): BasketItemBatchInput | null {
  if (!raw || typeof raw !== "object") return null
  const item = raw as Record<string, unknown>
  const productName = cleanText(item.product_name)
  if (!productName) return null
  return {
    product_name: productName,
    price: cleanNumber(item.price),
    mrp: cleanNumber(item.mrp),
    unit: cleanText(item.unit),
    image_url: cleanText(item.image_url),
    image_bank_id: cleanText(item.image_bank_id),
    brand: cleanText(item.brand),
    category: cleanText(item.category),
    thumb_url: cleanText(item.thumb_url),
    source: cleanText(item.source),
    needs_details: typeof item.needs_details === "boolean" ? item.needs_details : null,
  }
}

function bodyToItems(body: Record<string, unknown>) {
  if (Array.isArray(body.items)) {
    return body.items.map(toBatchInput).filter((item): item is BasketItemBatchInput => Boolean(item))
  }
  const single = toBatchInput(body)
  return single ? [single] : []
}

// Append one or many items to a basket. Rejects with 403 when the basket is full.
// User-owned mutation — never cache.
async function addBasketItems(request: Request, context: { params: Promise<{ id: string }> }) {
  const params = await context.params
  const ctx = await getOwnedBasket(params.id)
  if ("error" in ctx) return NextResponse.json({ error: ctx.error }, { status: ctx.status })
  const { supabase, basket } = ctx

  const [limited, parsed] = await Promise.all([
    rateLimit("basket-items-add", basket.store_id, { limit: 120, windowMs: 60_000 }),
    readJsonWithLimit<Record<string, unknown>>(request, MAX_ITEMS_BODY_CHARS),
  ])
  if (limited.limited) return rateLimitResponse(limited)
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: parsed.status })
  const body = parsed.data

  const requestedItems = bodyToItems(body)
  if (requestedItems.length === 0) return NextResponse.json({ error: "product_name is required" }, { status: 400 })
  const isBatch = Array.isArray(body.items)

  const { data: currentItems, error: currentItemsError } = await supabase
    .from("basket_items")
    .select("id, image_bank_id")
    .eq("basket_id", basket.id)
  if (currentItemsError) return NextResponse.json({ error: currentItemsError.message }, { status: 500 })

  const currentCount = currentItems?.length ?? 0
  if ((currentCount ?? 0) >= MAX_ITEMS_PER_BASKET) {
    return NextResponse.json(
      { error: `"${basket.name}" is full (${MAX_ITEMS_PER_BASKET} products max).` },
      { status: 403 }
    )
  }

  const existingImageBankIds = new Set<string>(
    ((currentItems ?? []) as Array<{ image_bank_id?: string | null }>)
      .map((item) => item.image_bank_id)
      .filter((id): id is string => Boolean(id))
  )
  const prepared = prepareBasketItemBatchRows({
    basketId: basket.id,
    currentCount,
    maxItems: MAX_ITEMS_PER_BASKET,
    existingImageBankIds,
    items: requestedItems,
  })

  if (prepared.rows.length === 0) {
    return NextResponse.json({
      ok: true,
      item: null,
      items: [],
      added: 0,
      duplicates: prepared.duplicateCount,
      skippedForCapacity: prepared.skippedForCapacity,
    })
  }

  const { data: insertedItems, error } = await supabase
    .from("basket_items")
    .insert(prepared.rows)
    .select("id, image_bank_id")
  if (error) {
    if (error.code === "23505") {
      return NextResponse.json({
        ok: true,
        item: null,
        items: [],
        added: 0,
        duplicates: requestedItems.length,
        skippedForCapacity: prepared.skippedForCapacity,
      })
    }
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  // Refresh basket preview_image_url if it was previously null.
  const previewUrl = prepared.rows.find((row) => row.image_url || row.thumb_url)?.image_url ?? prepared.rows.find((row) => row.thumb_url)?.thumb_url
  if (previewUrl) {
    await supabase
      .from("baskets")
      .update({ preview_image_url: previewUrl })
      .eq("id", basket.id)
      .is("preview_image_url", null)
  }

  const added = insertedItems?.length ?? prepared.rows.length

  return NextResponse.json(
    {
      ok: true,
      item: isBatch ? null : insertedItems?.[0] ?? null,
      items: insertedItems ?? [],
      added,
      duplicates: prepared.duplicateCount,
      skippedForCapacity: prepared.skippedForCapacity,
    },
    { status: 201 }
  )
}

export const POST = withLogging(withNoStore(addBasketItems))
