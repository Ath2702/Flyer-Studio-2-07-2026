import { NextResponse } from "next/server"
import { createClient } from "@supabase/supabase-js"

import { withNoStore } from "@/lib/server/cache-control"
import { fetchWithTimeout } from "@/lib/server/fetch-timeout"
import { withLogging } from "@/lib/server/logger"
import { rateLimit, rateLimitResponse, requireAccountCapability } from "@/lib/server/request-guards"
import { getServerSupabase } from "@/lib/supabase/server"

// Background removal calls the PAID remove.bg API and uploads with the service-role key,
// so this route must require an authenticated user and be rate-limited — otherwise anyone
// with the URL can run up cost and write to storage.
const MAX_FILE_BYTES = 12 * 1024 * 1024 // 12 MB

// Local Playwright/dev convenience only. NEXT_PUBLIC_DEV_PREVIEW must never be set in production.
function isDevPreview() {
  return process.env.NEXT_PUBLIC_DEV_PREVIEW === "1"
}

async function authenticate() {
  if (isDevPreview()) return { rateKey: "dev" as const, userId: "dev" as const }

  const supabase = await getServerSupabase()
  if (!supabase) return { error: "Supabase not configured" as const, status: 500 as const }

  const { data: userResult } = await supabase.auth.getUser()
  if (!userResult.user) return { error: "Not authenticated" as const, status: 401 as const }

  const account = await requireAccountCapability(supabase, userResult.user.id, "canUseEditor", userResult.user.email)
  if (!account.ok) return { error: account.access?.message ?? "Account access restricted", status: account.response.status }

  return { rateKey: userResult.user.id, userId: userResult.user.id }
}

// Paid background removal + private storage upload — never cache.
async function removeBackground(request: Request) {
  const auth = await authenticate()
  if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })
  const limited = await rateLimit("remove-bg", auth.rateKey, { limit: 10, windowMs: 60_000 })
  if (limited.limited) return rateLimitResponse(limited)

  const apiKey = process.env.REMOVE_BG_API_KEY
  if (!apiKey) {
    return NextResponse.json({ error: "REMOVE_BG_API_KEY not configured" }, { status: 501 })
  }

  const formData = await request.formData()
  const file = formData.get("image") as File | null
  if (!file) {
    return NextResponse.json({ error: "Image file is required" }, { status: 400 })
  }
  if (typeof file.size === "number" && file.size > MAX_FILE_BYTES) {
    return NextResponse.json({ error: "Image too large (max 12 MB)" }, { status: 413 })
  }
  if (file.type && !file.type.startsWith("image/")) {
    return NextResponse.json({ error: "File must be an image" }, { status: 400 })
  }

  const bgFormData = new FormData()
  bgFormData.append("image_file", file)
  bgFormData.append("size", "auto")

  let bgRes: Response
  try {
    bgRes = await fetchWithTimeout("https://api.remove.bg/v1.0/removebg", {
      method: "POST",
      headers: { "X-Api-Key": apiKey },
      body: bgFormData,
    })
  } catch {
    return NextResponse.json({ error: "Background removal timed out. Please try again." }, { status: 504 })
  }

  if (!bgRes.ok) {
    // Don't echo the provider's raw error body back to the client.
    return NextResponse.json({ error: "Background removal failed. Please try again." }, { status: 502 })
  }

  const buffer = await bgRes.arrayBuffer()
  const filename = `rmbg_${Date.now()}.png`

  const serviceUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!serviceUrl || !serviceKey) {
    return NextResponse.json({ error: "Storage is not configured" }, { status: 501 })
  }

  const supabase = createClient(serviceUrl, serviceKey)

  // Tenant-scope the object path so users can't enumerate/overwrite each other's
  // uploads in the shared store-uploads bucket.
  const objectPath = `rmbg/${auth.userId}/${filename}`
  const { data: upload, error: uploadError } = await supabase.storage
    .from("store-uploads")
    .upload(objectPath, buffer, { contentType: "image/png", upsert: false })

  if (uploadError) {
    return NextResponse.json({ error: uploadError.message }, { status: 500 })
  }

  const { data: signed, error: signError } = await supabase.storage
    .from("store-uploads")
    .createSignedUrl(upload.path, 60 * 60 * 24 * 7) // 7 days

  if (signError || !signed) {
    return NextResponse.json({ error: "Could not sign URL" }, { status: 500 })
  }

  return NextResponse.json({ url: signed.signedUrl })
}

export const POST = withLogging(withNoStore(removeBackground))
