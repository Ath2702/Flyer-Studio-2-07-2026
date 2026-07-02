import { NextResponse } from "next/server"

import {
  ONBOARDING_PRIVACY_VERSION,
  ONBOARDING_TERMS_VERSION,
  validateStoreOnboardingInput,
} from "@/lib/onboarding"
import { withNoStore } from "@/lib/server/cache-control"
import { withLogging } from "@/lib/server/logger"
import { readJsonWithLimit, requireAuth } from "@/lib/server/request-guards"

const MAX_ONBOARDING_BODY_CHARS = 8 * 1024

async function completeOnboarding(request: Request) {
  const auth = await requireAuth()
  if (!auth.ok) return auth.response

  const parsed = await readJsonWithLimit(request, MAX_ONBOARDING_BODY_CHARS)
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: parsed.status })

  const validated = validateStoreOnboardingInput(parsed.data as Record<string, unknown>)
  if (!validated.ok) {
    return NextResponse.json({
      error: "Please complete the required setup fields.",
      fields: validated.errors,
    }, { status: 400 })
  }

  const now = new Date().toISOString()
  const payload = {
    name: validated.value.storeName,
    whatsapp_number: validated.value.mobile,
    country_code: validated.value.countryCode,
    state: validated.value.state,
    address: validated.value.state,
    store_category: validated.value.storeCategory,
    terms_accepted_at: now,
    terms_version: ONBOARDING_TERMS_VERSION,
    privacy_accepted_at: now,
    privacy_version: ONBOARDING_PRIVACY_VERSION,
    onboarding_completed_at: now,
  }

  const { data: existing, error: existingError } = await auth.supabase
    .from("stores")
    .select("id")
    .eq("owner_id", auth.user.id)
    .maybeSingle()

  if (existingError) {
    return NextResponse.json({ error: existingError.message }, { status: 500 })
  }

  if (!existing) {
    const { error } = await auth.supabase.from("stores").insert({
      owner_id: auth.user.id,
      currency: "INR",
      price_code: "MRP",
      default_paper_size: "A4",
      default_language: "en",
      brand_primary_color: "#ED1648",
      brand_accent_color: "#FFD700",
      ...payload,
    })

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ success: true })
  }

  const { error } = await auth.supabase
    .from("stores")
    .update(payload)
    .eq("owner_id", auth.user.id)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}

export const POST = withLogging(withNoStore(completeOnboarding))
