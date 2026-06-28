import { NextResponse } from "next/server"

import { createDemoFlyer } from "@/lib/sample-data"
import { getTemplateBySlug } from "@/lib/sample-templates"
import { withNoStore } from "@/lib/server/cache-control"
import { withLogging } from "@/lib/server/logger"
import { rateLimit, rateLimitResponse, readJsonWithLimit } from "@/lib/server/request-guards"
import { getServerSupabase } from "@/lib/supabase/server"

const MAX_CREATE_BODY_CHARS = 8 * 1024

interface CreateFlyerBody {
  templateSlug: string
  title?: string
}

// User-owned flyer creation — never cache.
async function createFlyer(request: Request) {
  const supabase = await getServerSupabase()
  if (!supabase) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 500 })
  }

  const { data: userResult } = await supabase.auth.getUser()
  const user = userResult.user
  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 })
  }

  const limited = await rateLimit("flyers-create", user.id, { limit: 20, windowMs: 60_000 })
  if (limited.limited) return rateLimitResponse(limited)

  const parsed = await readJsonWithLimit<CreateFlyerBody>(request, MAX_CREATE_BODY_CHARS)
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: parsed.status })
  const body = parsed.data

  if (!body.templateSlug) {
    return NextResponse.json({ error: "templateSlug is required" }, { status: 400 })
  }

  const [storeResult, templateResult] = await Promise.all([
    supabase
      .from("stores")
      .select("id")
      .eq("owner_id", user.id)
      .maybeSingle(),
    supabase
      .from("templates")
      .select("id")
      .eq("slug", body.templateSlug)
      .maybeSingle(),
  ])

  const store = storeResult.data

  if (!store) {
    return NextResponse.json({ error: "Store not found" }, { status: 404 })
  }

  const template = templateResult.data

  if (!template) {
    return NextResponse.json({ error: "Template not found" }, { status: 404 })
  }

  const localTemplate = getTemplateBySlug(body.templateSlug)
  const demoFlyer = localTemplate ? createDemoFlyer(body.templateSlug) : null

  const { data: flyer, error } = await supabase
    .from("flyers")
    .insert({
      store_id: store.id,
      template_id: template.id,
      title: body.title ?? demoFlyer?.title ?? "New Flyer",
      status: "draft",
      language: demoFlyer?.language ?? localTemplate?.language ?? "en",
      product_states: demoFlyer?.product_states ?? [],
      grid_layout: demoFlyer?.zones?.productGrid.grid_layout ?? demoFlyer?.grid_layout ?? null,
      editable_text_overrides: demoFlyer?.editable_text_overrides ?? {},
      copy_overrides: demoFlyer?.copyOverrides ?? demoFlyer?.zones?.copyOverrides ?? {},
      header_image_url: demoFlyer?.header_image_url ?? localTemplate?.hero_image_url ?? null,
      header_background_color: demoFlyer?.header_background_color ?? localTemplate?.color_palette.primary ?? null,
      zones: demoFlyer?.zones ?? null,
    })
    .select("id")
    .single()

  if (error || !flyer) {
    return NextResponse.json({ error: error?.message ?? "Failed to create flyer" }, { status: 500 })
  }

  return NextResponse.json({ flyerId: flyer.id })
}

export const POST = withLogging(withNoStore(createFlyer))
