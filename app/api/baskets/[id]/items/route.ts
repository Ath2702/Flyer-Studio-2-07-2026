import { NextResponse } from "next/server"

import { MAX_ITEMS_PER_BASKET } from "@/lib/baskets"
import { getServerSupabase } from "@/lib/supabase/server"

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

  return {
    supabase,
    basket: {
      id: basket.id as string,
      store_id: basket.store_id as string,
      name: basket.name as string,
    },
  }
}

// Append a single item to a basket. Rejects with 403 when the basket is full.
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const params = await context.params
  const ctx = await getOwnedBasket(params.id)
  if ("error" in ctx) return NextResponse.json({ error: ctx.error }, { status: ctx.status })
  const { supabase, basket } = ctx

  const body = (await request.json().catch(() => null)) as {
    product_name?: unknown
    price?: unknown
    mrp?: unknown
    unit?: unknown
    image_url?: unknown
    image_bank_id?: unknown
  } | null
  if (!body) return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 })

  const product_name = typeof body.product_name === "string" ? body.product_name.trim() : ""
  if (!product_name) return NextResponse.json({ error: "product_name is required" }, { status: 400 })

  const { count: currentCount } = await supabase
    .from("basket_items")
    .select("id", { count: "exact", head: true })
    .eq("basket_id", basket.id)

  if ((currentCount ?? 0) >= MAX_ITEMS_PER_BASKET) {
    return NextResponse.json(
      { error: `"${basket.name}" is full (${MAX_ITEMS_PER_BASKET} products max).` },
      { status: 403 }
    )
  }

  const row = {
    basket_id: basket.id,
    position: currentCount ?? 0,
    product_name,
    price: typeof body.price === "number" && Number.isFinite(body.price) ? body.price : null,
    mrp: typeof body.mrp === "number" && Number.isFinite(body.mrp) ? body.mrp : null,
    unit: typeof body.unit === "string" && body.unit.trim() ? body.unit.trim() : null,
    image_url: typeof body.image_url === "string" && body.image_url.trim() ? body.image_url : null,
    image_bank_id: typeof body.image_bank_id === "string" && body.image_bank_id.trim() ? body.image_bank_id : null,
  }

  const { data: item, error } = await supabase.from("basket_items").insert(row).select("id").single()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Refresh basket preview_image_url if it was previously null.
  if (row.image_url) {
    await supabase
      .from("baskets")
      .update({ preview_image_url: row.image_url })
      .eq("id", basket.id)
      .is("preview_image_url", null)
  }

  return NextResponse.json({ ok: true, item }, { status: 201 })
}
