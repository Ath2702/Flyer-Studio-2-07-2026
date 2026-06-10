import { NextResponse } from "next/server"

import { getServerSupabase } from "@/lib/supabase/server"

interface CreateFlyerBody {
  templateSlug: string
  title?: string
}

export async function POST(request: Request) {
  const supabase = getServerSupabase()
  if (!supabase) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 500 })
  }

  const { data: userResult } = await supabase.auth.getUser()
  const user = userResult.user
  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 })
  }

  let body: CreateFlyerBody
  try {
    body = (await request.json()) as CreateFlyerBody
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 })
  }

  if (!body.templateSlug) {
    return NextResponse.json({ error: "templateSlug is required" }, { status: 400 })
  }

  const { data: store } = await supabase
    .from("stores")
    .select("id")
    .eq("owner_id", user.id)
    .maybeSingle()

  if (!store) {
    return NextResponse.json({ error: "Store not found" }, { status: 404 })
  }

  const { data: template } = await supabase
    .from("templates")
    .select("id")
    .eq("slug", body.templateSlug)
    .maybeSingle()

  if (!template) {
    return NextResponse.json({ error: "Template not found" }, { status: 404 })
  }

  const { data: flyer, error } = await supabase
    .from("flyers")
    .insert({
      store_id: store.id,
      template_id: template.id,
      title: body.title ?? "New Flyer",
      status: "draft",
      language: "en",
      product_states: [],
    })
    .select("id")
    .single()

  if (error || !flyer) {
    return NextResponse.json({ error: error?.message ?? "Failed to create flyer" }, { status: 500 })
  }

  return NextResponse.json({ flyerId: flyer.id })
}
