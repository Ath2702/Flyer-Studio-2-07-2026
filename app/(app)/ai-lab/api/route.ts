import { NextResponse } from "next/server"
import type { SupabaseClient } from "@supabase/supabase-js"

import { AI_IMAGE_GENERATION_ERROR, generateFlyerCopy, generateHeroImage, resolveCopyProvider, type AILabTier } from "@/lib/ai-lab/ai-provider"
import { buildAILabPrompt, buildHeroImagePrompt, detectContextSignals, normalizeImageDirection, normalizeRegenerateReason } from "@/lib/ai-lab/prompt-builder"
import { resolveAILabEntitlement } from "@/lib/ai-lab/server-entitlement"
import {
  AI_LAB_IMAGE_MONTHLY_LIMIT,
  aiLabDailyLimit,
  countThisMonthsImages,
  countTodaysGenerations,
  recordGeneration,
  recordImage,
} from "@/lib/ai-lab/server-usage"
import { MAX_ITEMS_PER_BASKET, type BasketItem, type BasketWithItems } from "@/lib/baskets"
import { getCurrencySymbol } from "@/lib/currency"
import { getServerSupabase } from "@/lib/supabase/server"
import { isAILabEnabled } from "@/lib/feature-flags"
import type { AILabInputs } from "@/lib/ai-lab/types"
import type { StoreCurrency, StoreProfile } from "@/lib/store-profile"
import type { Lang, PaperSize } from "@/lib/types"

// Sentinel for the device-local basket draft (defined here to avoid importing the
// client-side local-basket module into this server route).
const LOCAL_BASKET_ID = "ai-lab-local-basket-draft"

const MAX_BODY_LENGTH = 200_000
const MAX_PROMPT_HINT_LENGTH = 200
const RATE_LIMIT = 5
const RATE_WINDOW_MS = 60_000
const PAPER_SIZES: PaperSize[] = ["A3", "A4", "A5"]
const AI_IMAGE_PROMPT_REQUIRED = "Please describe your flyer so the AI knows what background to create."

const rateLimits = new Map<string, { count: number; resetAt: number }>()

// Local Playwright/dev convenience only. NEXT_PUBLIC_DEV_PREVIEW must never be set in production.
function isDevPreview() {
  return process.env.NEXT_PUBLIC_DEV_PREVIEW === "1"
}

function logImageDiagnostic(event: string, data: Record<string, unknown>) {
  if (process.env.NODE_ENV !== "production" || isDevPreview()) {
    console.info(`[AI Lab image] ${event}`, data)
  }
}

function imagePresence(url: string | null | undefined) {
  if (!url) return { generatedImagePresent: false, generatedImageKind: null }
  return {
    generatedImagePresent: true,
    generatedImageKind: url.startsWith("data:") ? "data-url" : "url",
  }
}

function isRateLimited(key: string) {
  const now = Date.now()
  const current = rateLimits.get(key)
  if (!current || current.resetAt <= now) {
    rateLimits.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS })
    return false
  }
  if (current.count >= RATE_LIMIT) return true
  current.count += 1
  return false
}

type RequestBody = {
  basketId?: unknown
  language?: unknown
  paperSize?: unknown
  promptHint?: unknown
  items?: unknown
  generateImage?: unknown // opt-in: premium only spends a paid AI hero image when true
  imageDirection?: unknown
  regenerateReason?: unknown
  store?: unknown // honored only under NEXT_PUBLIC_DEV_PREVIEW
  tier?: unknown // honored only under NEXT_PUBLIC_DEV_PREVIEW (for testing the premium path)
}

function basketFromClientItems(items: unknown): BasketWithItems {
  const list = Array.isArray(items) ? items : []
  const sanitized: BasketItem[] = []
  list.forEach((raw, index) => {
    if (!raw || typeof raw !== "object") return
    const item = raw as Record<string, unknown>
    const name = typeof item.product_name === "string" ? item.product_name.trim() : ""
    if (!name) return
    sanitized.push({
      id: `local-${index}`,
      basket_id: LOCAL_BASKET_ID,
      position: index,
      product_name: name,
      price: typeof item.price === "number" && Number.isFinite(item.price) ? item.price : null,
      mrp: typeof item.mrp === "number" && Number.isFinite(item.mrp) ? item.mrp : null,
      unit: typeof item.unit === "string" && item.unit.trim() ? item.unit.trim() : null,
      image_url: typeof item.image_url === "string" && item.image_url.trim() ? item.image_url : null,
      image_bank_id: typeof item.image_bank_id === "string" && item.image_bank_id.trim() ? item.image_bank_id : null,
    })
  })
  return {
    id: LOCAL_BASKET_ID,
    store_id: "local",
    name: "Local basket",
    created_at: new Date().toISOString(),
    preview_image_url: null,
    items: sanitized.slice(0, MAX_ITEMS_PER_BASKET),
  }
}

async function fetchOwnedBasket(
  supabase: SupabaseClient,
  basketId: string,
  storeId: string
): Promise<BasketWithItems | { error: string; status: number }> {
  const { data: basket, error } = await supabase
    .from("baskets")
    .select("id, store_id, name, created_at, preview_image_url")
    .eq("id", basketId)
    .maybeSingle()

  if (error) return { error: error.message, status: 500 }
  if (!basket) return { error: "Basket not found", status: 404 }
  if ((basket as { store_id?: string }).store_id !== storeId) return { error: "Forbidden", status: 403 }

  const { data: items, error: itemsError } = await supabase
    .from("basket_items")
    .select("id, basket_id, position, product_name, price, mrp, unit, image_url, image_bank_id")
    .eq("basket_id", basketId)
    .order("position", { ascending: true })

  if (itemsError) return { error: itemsError.message, status: 500 }

  return { ...(basket as Omit<BasketWithItems, "items">), items: (items ?? []) as BasketItem[] }
}

async function buildServerStoreProfile(supabase: SupabaseClient, storeId: string): Promise<StoreProfile> {
  const { data } = await supabase
    .from("stores")
    .select(
      "name, name_mr, tagline, logo_url, brand_primary_color, brand_accent_color, whatsapp_number, address, currency, price_code, default_paper_size, default_language"
    )
    .eq("id", storeId)
    .maybeSingle()

  return mapStoreRowToProfile(data as Record<string, unknown> | null)
}

function mapStoreRowToProfile(data: Record<string, unknown> | null): StoreProfile {
  const currency = ((data?.currency as StoreCurrency | null) ?? "INR") as StoreCurrency
  const countryCode = currency === "INR" ? "IN" : "US"
  const paper = (data?.default_paper_size as StoreProfile["default_paper_size"] | null) ?? "A4"
  const language = (data?.default_language as Lang | null) ?? "en"

  return {
    name: (data?.name as string | null) ?? "My Store",
    name_mr: (data?.name_mr as string | null) ?? undefined,
    tagline: (data?.tagline as string | null) ?? undefined,
    logo_url: (data?.logo_url as string | null) ?? undefined,
    whatsapp_number: (data?.whatsapp_number as string | null) ?? "",
    address: (data?.address as string | null) ?? "",
    country_code: countryCode,
    primary_color: (data?.brand_primary_color as string | null) ?? "#ED1648",
    accent_color: (data?.brand_accent_color as string | null) ?? "#FFD700",
    default_paper_size: paper,
    default_language: language,
    price_code: (data?.price_code as string | null) ?? "MRP",
    currency,
    currency_symbol: currency === "INR" ? "₹" : getCurrencySymbol(currency),
    disclaimer: "",
  }
}

export async function POST(request: Request) {
  // AI Lab is hidden from the public until it's ready (see lib/feature-flags.ts).
  if (!isAILabEnabled()) {
    return NextResponse.json({ error: "AI Lab is not available yet.", code: "feature_disabled" }, { status: 503 })
  }

  const dev = isDevPreview()

  let supabase: SupabaseClient | null = null
  let userId: string | null = null
  if (!dev) {
    supabase = await getServerSupabase()
    if (!supabase) return NextResponse.json({ error: "Supabase not configured" }, { status: 500 })
    const { data: userResult } = await supabase.auth.getUser()
    if (!userResult.user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 })
    userId = userResult.user.id
  }

  if (isRateLimited(userId ?? "dev")) {
    return NextResponse.json({ error: "Rate limit exceeded. Please wait a moment." }, { status: 429 })
  }

  // Body (size-limited).
  const text = await request.text()
  if (text.length > MAX_BODY_LENGTH) {
    return NextResponse.json({ error: "Request body too large" }, { status: 413 })
  }
  let body: RequestBody
  try {
    body = JSON.parse(text) as RequestBody
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 })
  }

  const language = typeof body.language === "string" && body.language.trim() ? body.language.trim().slice(0, 12) : "en"
  const paperSize = PAPER_SIZES.includes(body.paperSize as PaperSize) ? (body.paperSize as PaperSize) : "A4"
  const promptHint =
    typeof body.promptHint === "string" && body.promptHint.trim()
      ? body.promptHint.trim().slice(0, MAX_PROMPT_HINT_LENGTH)
      : ""
  const basketId = typeof body.basketId === "string" ? body.basketId.trim() : ""
  const wantImage = body.generateImage === true

  logImageDiagnostic("image option checked", { imageOptionChecked: wantImage })
  if (wantImage && !promptHint) {
    return NextResponse.json(
      { error: AI_IMAGE_PROMPT_REQUIRED, code: "image_prompt_required" },
      { status: 400 }
    )
  }

  // Entitlement (server-authoritative). AI Lab requires Pro; AI Pass unlocks premium tier.
  let tier: AILabTier = "standard"
  let storeId: string | null = null
  if (!dev && supabase && userId) {
    const entitlement = await resolveAILabEntitlement(supabase, userId)
    if (!entitlement) return NextResponse.json({ error: "Store not found" }, { status: 404 })
    if (!entitlement.isPro) {
      return NextResponse.json(
        { error: "AI Lab is a Pro feature. Upgrade to Pro to generate flyers.", code: "not_entitled" },
        { status: 403 }
      )
    }
    tier = entitlement.tier
    storeId = entitlement.storeId

    const used = await countTodaysGenerations(supabase, storeId)
    if (used >= aiLabDailyLimit(tier)) {
      return NextResponse.json(
        { error: "You've used today's AI Lab flyers. It resets at midnight.", code: "daily_limit" },
        { status: 429 }
      )
    }
  } else if (dev && body.tier === "premium") {
    // Dev-preview only: lets headless tests exercise the premium Nano Banana hero path.
    tier = "premium"
  }

  // Resolve the basket. Default to the client-sent items (the user's own content), then prefer the
  // authenticated server copy when it actually returns items. This keeps ownership verification for
  // saved baskets in production while never blocking a valid basket in dev-preview (no auth) or on an
  // RLS/timing miss. The items are user-provided content, and the daily/image caps still apply.
  let basket: BasketWithItems = basketFromClientItems(body.items)
  if (!dev && supabase && storeId && basketId && basketId !== LOCAL_BASKET_ID) {
    const fetched = await fetchOwnedBasket(supabase, basketId, storeId)
    if (!("error" in fetched) && fetched.items.length > 0) {
      basket = fetched
    }
  }
  if (basket.items.length === 0) {
    return NextResponse.json({ error: "Add at least one product to the basket." }, { status: 400 })
  }

  // Store profile (server source of truth; client `store` honored only in dev preview).
  const store =
    !dev && supabase && storeId
      ? await buildServerStoreProfile(supabase, storeId)
      : mapStoreRowToProfile((dev && body.store && typeof body.store === "object" ? (body.store as Record<string, unknown>) : null))

  const imageDirection = normalizeImageDirection(body.imageDirection, {
    language,
    promptHint,
    basketName: basket.name,
    productNames: basket.items.map((item) => item.product_name),
  })
  const regenerateReason = normalizeRegenerateReason(body.regenerateReason)
  const inputs: AILabInputs = { basket_id: basket.id, language, paper_size: paperSize, image_direction: imageDirection, ...(regenerateReason ? { regenerate_reason: regenerateReason } : {}) }
  const context = detectContextSignals(inputs, basket, store, promptHint)
  let prompt = buildAILabPrompt(context, basket, store)
  if (promptHint) {
    prompt += `\n\nUSER REQUEST (prioritize this intent over auto-detection): "${promptHint}"`
  }

  // MARGIN GUARD: a paid AI hero image is generated ONLY when (a) the user explicitly opted in
  // (on-demand) AND (b) they're under the monthly cap. Available to any entitled (Pro) AI Lab
  // user — AI Pass is no longer required, since on-demand + the hard monthly cap already keep a
  // single user from ever blowing the AI budget (~₹3/image x cap). AI Pass can later differentiate
  // on image model/quality or a higher cap.
  let allowAIImage = wantImage
  let imageLimitReached = false
  if (allowAIImage && !dev && supabase && storeId) {
    const imagesUsed = await countThisMonthsImages(supabase, storeId)
    if (imagesUsed >= AI_LAB_IMAGE_MONTHLY_LIMIT) {
      allowAIImage = false
      imageLimitReached = true
      logImageDiagnostic("provider response", {
        imageOptionChecked: wantImage,
        allowAIImage,
        imageLimitReached,
        providerResponseStatus: "monthly-cap-reached",
        generatedImagePresent: false,
      })
      return NextResponse.json(
        { error: AI_IMAGE_GENERATION_ERROR, code: "image_generation_failed", imageLimitReached },
        { status: 429 }
      )
    }
  }

  try {
    const copy = await generateFlyerCopy(prompt, { tier })
    const imagePrompt = buildHeroImagePrompt(context, copy, promptHint, basket, imageDirection, regenerateReason)
    logImageDiagnostic("prompt sent to image provider", {
      imageOptionChecked: wantImage,
      allowAIImage,
      prompt: imagePrompt,
    })
    const heroImageUrl = await generateHeroImage(imagePrompt, { tier, allowAIImage })
    logImageDiagnostic("generated image presence", {
      imageOptionChecked: wantImage,
      allowAIImage,
      ...imagePresence(heroImageUrl),
    })

    if (!dev && supabase && storeId) {
      await recordGeneration(supabase, storeId, {
        tier,
        basket_id: basket.id,
        language,
        provider: resolveCopyProvider(),
      })
      // Count only an actually-produced paid image (a data: URL means Nano Banana succeeded;
      // a Pollinations/free fallback URL is not billable and is not counted against the cap).
      if (allowAIImage && heroImageUrl.startsWith("data:")) {
        await recordImage(supabase, storeId, {
          model: process.env.GEMINI_IMAGE_MODEL || "gemini-3.1-flash-image",
          basket_id: basket.id,
        })
      }
    }

    return NextResponse.json({ copy, heroImageUrl, heroImagePrompt: imagePrompt, palette: copy.palette, tier, imageLimitReached })
  } catch (error) {
    const message = error instanceof Error ? error.message : "AI Lab generation failed"
    const status = /API_KEY|not configured/i.test(message) ? 500 : 502
    const code = message === AI_IMAGE_GENERATION_ERROR ? "image_generation_failed" : undefined
    return NextResponse.json({ error: message, ...(code ? { code } : {}) }, { status })
  }
}
