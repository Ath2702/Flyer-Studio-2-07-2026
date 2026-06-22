import { NextResponse } from "next/server"

import { buildPaletteFromPixels } from "@/lib/palette"
import { buildPaletteWrapper, isPaletteWrapper, type PaletteWrapper } from "@/lib/palette/wrapper"
import { isTemplateAdmin } from "@/lib/server/admin"
import { getClientIp, rateLimit, rateLimitResponse, readJsonWithLimit } from "@/lib/server/request-guards"
import { getServerSupabase } from "@/lib/supabase/server"

export const runtime = "nodejs"

// Cap the posted pixel buffer so a downsampled hero (e.g. 64x64) is fine but we
// never decode a giant payload. 64*64*4 = 16384; allow a generous 200*200.
const MAX_PIXELS_LEN = 200 * 200 * 4
// JSON envelope cap (~200*200 RGBA numbers serialized + metadata).
const MAX_BODY_CHARS = 2 * 1024 * 1024

type ExtractBody = {
  mode?: "extract"
  pixels?: unknown
  bits?: unknown
  variant?: unknown
  geminiReview?: unknown
}

type SaveBody = {
  mode: "save_default"
  templateSlug?: unknown
  wrapper?: unknown
}

function isNumberArray(value: unknown): value is number[] {
  return Array.isArray(value) && value.length > 0 && value.length % 4 === 0
}

async function handleExtract(body: ExtractBody) {
  if (!isNumberArray(body.pixels)) {
    return NextResponse.json({ error: "pixels must be a non-empty RGBA array (length divisible by 4)" }, { status: 400 })
  }
  if (body.pixels.length > MAX_PIXELS_LEN) {
    return NextResponse.json({ error: "pixels payload too large; downsample the hero first" }, { status: 413 })
  }

  const bits = typeof body.bits === "number" ? body.bits : undefined
  const variant = typeof body.variant === "number" ? body.variant : 0

  let wrapper: PaletteWrapper = buildPaletteFromPixels(body.pixels, { bits, variant })

  if (body.geminiReview === true) {
    // Lazy import so the deterministic path (and the build) never depends on it.
    const { reviewPaletteWithGemini } = await import("@/lib/palette/gemini-review")
    const reviewed = await reviewPaletteWithGemini(wrapper)
    wrapper = buildPaletteWrapper({
      palette: reviewed.palette,
      extracted_colors: wrapper.extracted_colors,
      confidence_score: wrapper.confidence_score,
      warnings: [...wrapper.warnings, ...reviewed.warnings],
      source: reviewed.changed ? "auto_v1_gemini" : "auto_v1",
    })
  }

  return NextResponse.json({ wrapper })
}

async function handleSaveDefault(body: SaveBody) {
  const slug = typeof body.templateSlug === "string" ? body.templateSlug.trim() : ""
  if (!slug) return NextResponse.json({ error: "templateSlug is required" }, { status: 400 })
  if (!isPaletteWrapper(body.wrapper)) {
    return NextResponse.json({ error: "wrapper (with a palette) is required" }, { status: 400 })
  }

  const supabase = await getServerSupabase()
  if (!supabase) return NextResponse.json({ error: "Supabase not configured" }, { status: 500 })

  const { data: userResult } = await supabase.auth.getUser()
  if (!userResult?.user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 })

  // Writing a template's default palette mutates GLOBAL data — require an admin.
  if (!isTemplateAdmin(userResult.user.id)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  const wrapper: PaletteWrapper = {
    ...body.wrapper,
    palette_source: body.wrapper.palette_source ?? "template_default",
  }

  const { error } = await supabase
    .from("templates")
    .update({ style_json: wrapper })
    .eq("slug", slug)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true, slug, wrapper })
}

export async function POST(request: Request) {
  const limited = rateLimit("templates-palette", getClientIp(request), { limit: 30, windowMs: 60_000 })
  if (limited.limited) return rateLimitResponse(limited)

  const parsed = await readJsonWithLimit<Record<string, unknown>>(request, MAX_BODY_CHARS)
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: parsed.status })
  const body = parsed.data
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 })
  }

  if (body.mode === "save_default") return handleSaveDefault(body as SaveBody)
  return handleExtract(body as ExtractBody)
}
