import { NextResponse } from "next/server"

import { buildPaletteFromPixels } from "@/lib/palette"
import { heroPaletteImageHash } from "@/lib/flyer/palette-extraction"
import { buildPaletteWrapper, isPaletteWrapper, type PaletteWrapper } from "@/lib/palette/wrapper"
import { normalizeTemplatePalette } from "@/lib/template-palette"
import { isTemplateAdmin } from "@/lib/server/admin"
import { withNoStore } from "@/lib/server/cache-control"
import { withLogging } from "@/lib/server/logger"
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
  imageUrl?: unknown
  bits?: unknown
  variant?: unknown
  width?: unknown
  height?: unknown
  imageHash?: unknown
  geminiReview?: unknown
  footerSource?: unknown
}

function footerSourceOption(value: unknown): "dominant" | "secondary" | "classic" | undefined {
  return value === "dominant" || value === "secondary" || value === "classic" ? value : undefined
}

type SaveBody = {
  mode: "save_default"
  templateSlug?: unknown
  wrapper?: unknown
}

function isNumberArray(value: unknown): value is number[] {
  return Array.isArray(value) && value.length > 0 && value.length % 4 === 0
}

function numberOption(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined
}

function stringOption(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined
}

function isBlockedImageHost(hostname: string): boolean {
  const host = hostname.toLowerCase()
  return (
    host === "localhost" ||
    host === "0.0.0.0" ||
    host === "::1" ||
    host.endsWith(".local") ||
    host.startsWith("127.") ||
    host.startsWith("10.") ||
    host.startsWith("192.168.") ||
    host.startsWith("169.254.") ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
  )
}

function parsePublicImageUrl(value: unknown): URL | null {
  if (typeof value !== "string" || !value.trim()) return null
  try {
    const url = new URL(value.trim())
    if (url.protocol !== "https:" && url.protocol !== "http:") return null
    if (isBlockedImageHost(url.hostname)) return null
    return url
  } catch {
    return null
  }
}

function normalizeIncomingWrapper(value: unknown): PaletteWrapper | null {
  if (!isPaletteWrapper(value)) return null
  const record = value as Partial<PaletteWrapper> & Record<string, unknown>
  return buildPaletteWrapper({
    palette: normalizeTemplatePalette(record),
    palette_custom: record.palette_custom,
    extracted_colors: Array.isArray(record.extracted_colors) ? record.extracted_colors.map(String) : [],
    confidence_score: typeof record.confidence_score === "number" ? record.confidence_score : 0,
    warnings: Array.isArray(record.warnings) ? record.warnings.map(String) : [],
    source: record.palette_source === "hero-auto" || record.palette_source === "fallback" || record.palette_source === "manual"
      ? record.palette_source
      : "manual",
    generatedAt: stringOption(record.palette_last_generated),
    imageHash: stringOption(record.palette_image_hash),
  })
}

async function handleExtract(body: ExtractBody) {
  let pixels = body.pixels
  let width = numberOption(body.width)
  let height = numberOption(body.height)

  if (!isNumberArray(pixels) && typeof body.imageUrl === "string") {
    const result = await readPixelsFromImageUrl(body.imageUrl)
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })
    pixels = result.pixels
    width = result.width
    height = result.height
  }

  if (!isNumberArray(pixels)) {
    return NextResponse.json({ error: "pixels must be a non-empty RGBA array (length divisible by 4)" }, { status: 400 })
  }
  if (pixels.length > MAX_PIXELS_LEN) {
    return NextResponse.json({ error: "pixels payload too large; downsample the hero first" }, { status: 413 })
  }

  const bits = numberOption(body.bits)
  const variant = numberOption(body.variant) ?? 0
  const imageHash = stringOption(body.imageHash) ?? (typeof body.imageUrl === "string" ? heroPaletteImageHash(body.imageUrl.trim()) : undefined)
  const footerSource = footerSourceOption(body.footerSource)

  let wrapper: PaletteWrapper = buildPaletteFromPixels(pixels, { bits, variant, width, height, imageHash, footerSource })

  // COST INVARIANT — do not break: the deterministic engine above is the ONLY
  // palette path for end users. The optional Gemini review below runs ONLY when a
  // caller explicitly opts in with geminiReview:true, which is reserved for the
  // admin template-onboarding tool (adding/importing a template + its hero). The
  // user-facing callers (HeroPaletteAutoSync, ColorEditor, ImageEditor) never send
  // it, so a user opening a template — or swapping in their own hero — costs ₹0 of
  // Gemini. Never wire geminiReview:true into a user-triggered request.
  if (body.geminiReview === true) {
    // Lazy import so the deterministic path (and the build) never depends on it.
    const { reviewPaletteWithGemini } = await import("@/lib/palette/gemini-review")
    const reviewed = await reviewPaletteWithGemini(wrapper)
    wrapper = buildPaletteWrapper({
      palette: reviewed.palette,
      palette_custom: wrapper.palette_custom,
      extracted_colors: wrapper.extracted_colors,
      confidence_score: wrapper.confidence_score,
      warnings: [...wrapper.warnings, ...reviewed.warnings, ...(reviewed.changed ? ["gemini-reviewed"] : [])],
      source: "hero-auto",
      imageHash: wrapper.palette_image_hash,
    })
  }

  return NextResponse.json({ wrapper })
}

async function readPixelsFromImageUrl(value: unknown): Promise<
  | { ok: true; pixels: number[]; width: number; height: number }
  | { ok: false; status: number; error: string }
> {
  const imageUrl = parsePublicImageUrl(value)
  if (!imageUrl) return { ok: false, status: 400, error: "imageUrl must be a public http(s) URL" }

  const response = await fetch(imageUrl.toString(), { cache: "no-store" })
  if (!response.ok) return { ok: false, status: 502, error: "Could not fetch hero image" }

  const contentLength = Number(response.headers.get("content-length") ?? 0)
  if (contentLength > 12 * 1024 * 1024) return { ok: false, status: 413, error: "Hero image is too large" }

  const arrayBuffer = await response.arrayBuffer()
  if (arrayBuffer.byteLength > 12 * 1024 * 1024) return { ok: false, status: 413, error: "Hero image is too large" }

  try {
    const sharp = (await import("sharp")).default
    const { data, info } = await sharp(Buffer.from(arrayBuffer))
      .resize(64, 64, { fit: "fill" })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true })
    return {
      ok: true,
      pixels: Array.from(data),
      width: info.width,
      height: info.height,
    }
  } catch {
    return { ok: false, status: 422, error: "Could not decode hero image" }
  }
}

async function handleSaveDefault(body: SaveBody) {
  const slug = typeof body.templateSlug === "string" ? body.templateSlug.trim() : ""
  if (!slug) return NextResponse.json({ error: "templateSlug is required" }, { status: 400 })
  const normalizedWrapper = normalizeIncomingWrapper(body.wrapper)
  if (!normalizedWrapper) {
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

  const wrapper: PaletteWrapper = normalizedWrapper

  const { error } = await supabase
    .from("templates")
    .update({ style_json: wrapper })
    .eq("slug", slug)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true, slug, wrapper })
}

// Pixel-buffer palette extraction + admin-only global template write — never cache.
async function paletteFromHero(request: Request) {
  const limited = await rateLimit("templates-palette", getClientIp(request), { limit: 30, windowMs: 60_000 })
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

export const POST = withLogging(withNoStore(paletteFromHero))
