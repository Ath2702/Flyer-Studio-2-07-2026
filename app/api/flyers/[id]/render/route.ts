import { NextResponse } from "next/server"

import { withNoStore } from "@/lib/server/cache-control"
import { withLogging } from "@/lib/server/logger"
import { resolveAccountAccess } from "@/lib/server/account-gate"
import { rateLimit, rateLimitResponse, readJsonWithLimit } from "@/lib/server/request-guards"
import { getServerSupabase } from "@/lib/supabase/server"

const MAX_PNG_BASE64_LENGTH = 8_000_000

// Local Playwright/dev convenience only. NEXT_PUBLIC_DEV_PREVIEW must never be set in production.
function isDevPreview() {
  return process.env.NEXT_PUBLIC_DEV_PREVIEW === "1"
}

async function readPayload(request: Request) {
  const parsed = await readJsonWithLimit<{ png_base64?: unknown }>(request, MAX_PNG_BASE64_LENGTH + 1024)
  if (!parsed.ok) return { error: parsed.error, status: parsed.status }
  if (typeof parsed.data.png_base64 !== "string" || parsed.data.png_base64.trim() === "") {
    return { error: "png_base64 is required" as const, status: 400 as const }
  }
  if (parsed.data.png_base64.length > MAX_PNG_BASE64_LENGTH) {
    return { error: "png_base64 is too large" as const, status: 413 as const }
  }
  return { png_base64: parsed.data.png_base64 }
}

async function authorizeFlyer(flyerId: string) {
  if (isDevPreview()) return { rateKey: `dev:${flyerId}` }

  const supabase = await getServerSupabase()
  if (!supabase) return { error: "Supabase not configured" as const, status: 500 as const }

  const { data: userResult } = await supabase.auth.getUser()
  const user = userResult.user
  if (!user) return { error: "Not authenticated" as const, status: 401 as const }

  const { data: flyer, error } = await supabase
    .from("flyers")
    .select("id, stores!inner(owner_id)")
    .eq("id", flyerId)
    .maybeSingle()

  if (error) return { error: error.message, status: 500 as const }
  if (!flyer) return { error: "Flyer not found" as const, status: 404 as const }

  const ownerId = (flyer as { stores?: { owner_id?: string } }).stores?.owner_id
  if (ownerId !== user.id) return { error: "Forbidden" as const, status: 403 as const }

  const access = await resolveAccountAccess(supabase, user.id, { accountEmail: user.email })
  if (!access) return { error: "Store not found" as const, status: 404 as const }
  if (!access.canExport) return { error: access.message ?? "Please upgrade your plan to export flyers.", status: 403 as const }

  return { rateKey: user.id }
}

// User-owned flyer render/export — never cache.
async function renderFlyer(request: Request, props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params
  const auth = await authorizeFlyer(id)
  if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const [limited, payload] = await Promise.all([
    rateLimit("flyers-render", auth.rateKey, { limit: 30, windowMs: 60_000 }),
    readPayload(request),
  ])
  if (limited.limited) return rateLimitResponse(limited)
  if ("error" in payload) return NextResponse.json({ error: payload.error }, { status: payload.status })

  return NextResponse.json({
    flyer_id: id,
    png_url: payload.png_base64,
    pdf_url: null
  })
}

export const POST = withLogging(withNoStore(renderFlyer))
