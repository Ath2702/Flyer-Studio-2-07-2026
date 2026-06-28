import { NextRequest, NextResponse } from "next/server"

import { consumeCredit } from "@/lib/credits"
import { isUnlimitedDemoAccount } from "@/lib/billing/demo-account"
import { MARATHI_CTA } from "@/lib/marathi-copy-bank"
import { buildPaletteWrapper } from "@/lib/palette/wrapper"
import { withNoStore } from "@/lib/server/cache-control"
import { fetchWithTimeout } from "@/lib/server/fetch-timeout"
import { withLogging } from "@/lib/server/logger"
import { rateLimit, rateLimitResponse, requireAccountCapability } from "@/lib/server/request-guards"
import { getServerSupabase } from "@/lib/supabase/server"
import { normalizeTemplatePalette } from "@/lib/template-palette"
import type { Lang, TemplateCopyBlock } from "@/lib/types"

export const runtime = "edge"

// Model name is env-overridable so a Google model deprecation is a .env change, not a code fix.
// gemini-1.5-flash was retired by Google; gemini-2.5-flash is the current cheap/fast default.
// Mirrors lib/ai-lab/gemini-client.ts — reuses the same GEMINI_TEXT_MODEL env var.
const TEXT_MODEL = process.env.GEMINI_TEXT_MODEL || "gemini-2.5-flash"

interface GenerateRequest {
  theme: string
  productSlots?: number
  targetLanguages?: Lang[]
  storeId?: string
}

interface TemplateBlueprint {
  name: string
  name_mr?: string
  slug: string
  description: string
  description_mr?: string
  title: string
  subtitle: string
  category: "festival" | "weekend-offer" | "combo-offer" | "limited-time" | "trending" | "best-picks" | "new"
  tags: string[]
  primary_color: string
  accent_color: string
  hero_image_prompt: string
  badges: ("hot" | "trending" | "new")[]
  defaultCopy?: {
    en?: Partial<TemplateCopyBlock>
    mr?: Partial<TemplateCopyBlock>
  }
}

function heroImageUrl(slug: string, prompt: string) {
  const seed = Array.from(slug).reduce((hash, character) => ((hash << 5) - hash + character.charCodeAt(0)) | 0, 0)
  const encoded = encodeURIComponent(`${prompt}, cinematic supermarket flyer banner, vibrant, photo-realistic, professional advertising`)
  return `https://image.pollinations.ai/prompt/${encoded}?width=1200&height=600&nologo=true&seed=${Math.abs(seed) % 1_000_000}`
}

function normalizeTargetLanguages(value: unknown): Lang[] {
  if (!Array.isArray(value)) return ["en"]
  const languages: Lang[] = ["en"]
  if (value.includes("hi")) languages.push("hi")
  if (value.includes("mr")) languages.push("mr")
  return languages
}

function buildDefaultCopy(blueprint: TemplateBlueprint, includeMarathi: boolean): { en: TemplateCopyBlock; mr?: TemplateCopyBlock } {
  const en: TemplateCopyBlock = {
    "hero.headline": blueprint.defaultCopy?.en?.["hero.headline"] ?? blueprint.title ?? blueprint.name.toUpperCase(),
    "hero.subheadline": blueprint.defaultCopy?.en?.["hero.subheadline"] ?? blueprint.subtitle ?? blueprint.description,
    "hero.offerDate": blueprint.defaultCopy?.en?.["hero.offerDate"] ?? "Limited time offer",
    "hero.ctaLabel": blueprint.defaultCopy?.en?.["hero.ctaLabel"] ?? "Visit today",
    "footer.contactLabel": blueprint.defaultCopy?.en?.["footer.contactLabel"] ?? "Contact Us",
    "footer.termsText": blueprint.defaultCopy?.en?.["footer.termsText"] ?? "Offers valid while stocks last. Prices subject to change.",
    "cta.visitToday": blueprint.defaultCopy?.en?.["cta.visitToday"] ?? "Visit today",
  }

  if (!includeMarathi) return { en }

  return {
    en,
    mr: {
      "hero.headline": blueprint.defaultCopy?.mr?.["hero.headline"] ?? blueprint.name_mr ?? blueprint.name,
      "hero.subheadline": blueprint.defaultCopy?.mr?.["hero.subheadline"] ?? blueprint.description_mr ?? blueprint.description,
      "hero.offerDate": blueprint.defaultCopy?.mr?.["hero.offerDate"] ?? "लिमिटेड टाइम ऑफर",
      "hero.ctaLabel": blueprint.defaultCopy?.mr?.["hero.ctaLabel"] ?? MARATHI_CTA["cta.visitToday"],
      "footer.contactLabel": blueprint.defaultCopy?.mr?.["footer.contactLabel"] ?? MARATHI_CTA["footer.contactLabel"],
      "footer.termsText": blueprint.defaultCopy?.mr?.["footer.termsText"] ?? MARATHI_CTA["footer.termsText"],
      "cta.visitToday": blueprint.defaultCopy?.mr?.["cta.visitToday"] ?? MARATHI_CTA["cta.visitToday"],
    },
  }
}

const MAX_BODY_LENGTH = 10_000
const MAX_THEME_LENGTH = 180

// Local Playwright/dev convenience only. NEXT_PUBLIC_DEV_PREVIEW must never be set in production.
function isDevPreview() {
  return process.env.NEXT_PUBLIC_DEV_PREVIEW === "1"
}

async function authenticate() {
  if (isDevPreview()) return { dev: true as const, rateKey: "dev" }

  const supabase = await getServerSupabase()
  if (!supabase) return { error: "Supabase not configured" as const, status: 500 as const }

  const { data: userResult } = await supabase.auth.getUser()
  const user = userResult.user
  if (!user) return { error: "Not authenticated" as const, status: 401 as const }

  return { dev: false as const, supabase, userId: user.id, userEmail: user.email ?? null, rateKey: user.id }
}

async function readPayload(request: Request) {
  const text = await request.text()
  if (text.length > MAX_BODY_LENGTH) {
    return { error: "Request body too large" as const, status: 413 as const }
  }

  try {
    return JSON.parse(text) as GenerateRequest
  } catch {
    return { error: "Invalid JSON body" as const, status: 400 as const }
  }
}

function validatePayload(body: GenerateRequest) {
  if (typeof body.theme !== "string" || !body.theme.trim()) {
    return { error: "Theme required" as const, status: 400 as const }
  }
  if (body.theme.length > MAX_THEME_LENGTH) {
    return { error: "Theme is too long" as const, status: 400 as const }
  }
  if (body.productSlots !== undefined && (!Number.isInteger(body.productSlots) || body.productSlots < 1 || body.productSlots > 30)) {
    return { error: "productSlots must be between 1 and 30" as const, status: 400 as const }
  }
  if (body.storeId !== undefined && (typeof body.storeId !== "string" || !body.storeId.trim())) {
    return { error: "storeId is invalid" as const, status: 400 as const }
  }
  return null
}

async function verifyStoreOwnership(auth: Awaited<ReturnType<typeof authenticate>>, storeId?: string) {
  if ("error" in auth) return null
  if (auth.dev) return null

  const query = auth.supabase
    .from("stores")
    .select("id, owner_id")

  if (storeId) {
    query.eq("id", storeId)
  }
  query.eq("owner_id", auth.userId)

  const { data: store, error } = await query.maybeSingle()
  if (error) return { error: error.message, status: 500 as const }
  if (!store) return { error: storeId ? "Forbidden" as const : "Store not found" as const, status: storeId ? 403 as const : 404 as const }

  const ownerId = (store as { owner_id?: string }).owner_id
  if (ownerId !== auth.userId) return { error: "Forbidden" as const, status: 403 as const }

  return null
}

// AI template generation (consumes credits, calls paid model) — never cache.
async function generateTemplate(req: NextRequest) {
  const auth = await authenticate()
  if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const body = await readPayload(req)
  if ("error" in body) return NextResponse.json({ error: body.error }, { status: body.status })

  const validation = validatePayload(body)
  if (validation) return NextResponse.json({ error: validation.error }, { status: validation.status })

  const ownership = await verifyStoreOwnership(auth, body.storeId?.trim())
  if (ownership) return NextResponse.json({ error: ownership.error }, { status: ownership.status })

  if (!auth.dev) {
    const account = await requireAccountCapability(auth.supabase, auth.userId, "canUseEditor", auth.userEmail)
    if (!account.ok) return account.response
  }

  const limited = await rateLimit("generate-template", auth.rateKey, { limit: 5, windowMs: 60_000 })
  if (limited.limited) return rateLimitResponse(limited)

  const { theme, productSlots = 6, targetLanguages } = body
  const languages = normalizeTargetLanguages(targetLanguages)
  const includeMarathi = languages.includes("mr")

  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    return NextResponse.json(
      {
        error: "GEMINI_API_KEY not configured",
        setupPath: "/store",
        message: "Add GEMINI_API_KEY to .env.local, then restart the dev server.",
      },
      { status: 500 }
    )
  }

  if (!auth.dev && !isUnlimitedDemoAccount(auth.userEmail)) {
    const creditResult = await consumeCredit(auth.supabase, auth.userId)
    if (!creditResult.ok) {
      if (creditResult.reason === "not_found") {
        return NextResponse.json({ error: "Store not found" }, { status: 404 })
      }
      return NextResponse.json(
        { error: "AI generation quota exceeded", state: creditResult.state },
        { status: 403 }
      )
    }
  }

  const prompt = includeMarathi
    ? `You are designing a bilingual supermarket flyer template. Generate a JSON blueprint for a flyer themed around: "${theme}".
Return ONLY raw JSON matching this TypeScript interface - no markdown, no commentary:

interface Blueprint {
  name: string;
  name_mr: string;
  slug: string;
  description: string;
  description_mr: string;
  title: string;
  subtitle: string;
  category: "festival" | "weekend-offer" | "combo-offer" | "limited-time" | "trending" | "best-picks" | "new";
  tags: string[];
  primary_color: string;
  accent_color: string;
  hero_image_prompt: string;
  badges: ("hot"|"trending"|"new")[];
  defaultCopy: {
    en: {
      "hero.headline": string;
      "hero.subheadline": string;
      "hero.offerDate": string;
      "footer.contactLabel": "Contact Us";
      "footer.termsText": string;
    };
    mr: {
      "hero.headline": string;
      "hero.subheadline": string;
      "hero.offerDate": string;
      "footer.contactLabel": "संपर्क करा";
      "footer.termsText": string;
    };
  };
}

Rules for Marathi copy:
- Natural, simple, promotional Marathi
- Do NOT use uppercase; Devanagari has no uppercase
- Keep commerce jargon in English: MRP, SAVE, OFF, BUY 1 GET 1 FREE
- Use Arabic numerals for prices and quantities
- Avoid Hindi-heavy phrasing; prefer Marathi-native words
- Keep brand names in Latin script when that is their primary script

The colors should match the theme's vibe. The hero_image_prompt should be vivid, theme-specific, and suitable for a supermarket flyer banner.`
    : `You are designing a supermarket flyer template. Generate a JSON blueprint for a flyer themed around: "${theme}".
Return ONLY raw JSON matching this TypeScript interface - no markdown, no commentary:

interface Blueprint {
  name: string;
  slug: string;
  description: string;
  title: string;
  subtitle: string;
  category: "festival" | "weekend-offer" | "combo-offer" | "limited-time" | "trending" | "best-picks" | "new";
  tags: string[];
  primary_color: string;
  accent_color: string;
  hero_image_prompt: string;
  badges: ("hot"|"trending"|"new")[];
  defaultCopy?: {
    en: {
      "hero.headline": string;
      "hero.subheadline": string;
      "hero.offerDate": string;
      "footer.contactLabel": "Contact Us";
      "footer.termsText": string;
    };
  };
}

The colors should match the theme's vibe. The hero_image_prompt should be vivid, theme-specific, and suitable for a supermarket flyer banner.`

  let geminiRes: Response
  try {
    geminiRes = await fetchWithTimeout(`https://generativelanguage.googleapis.com/v1beta/models/${TEXT_MODEL}:generateContent?key=${apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.9,
        },
      }),
    })
  } catch {
    // Timeout/abort or network failure — don't leak provider internals.
    return NextResponse.json({ error: "Template generation timed out. Please try again." }, { status: 504 })
  }

  if (!geminiRes.ok) {
    return NextResponse.json({ error: "Template generation failed. Please try again." }, { status: 502 })
  }

  const data = await geminiRes.json()
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text

  if (!text) {
    return NextResponse.json({ error: "Empty response from Gemini" }, { status: 502 })
  }

  let blueprint: TemplateBlueprint
  try {
    blueprint = JSON.parse(text) as TemplateBlueprint
  } catch {
    return NextResponse.json({ error: "Gemini returned invalid JSON", raw: text }, { status: 502 })
  }

  const defaultCopy = buildDefaultCopy(blueprint, includeMarathi)
  const fallbackStyle = normalizeTemplatePalette({
    primary_color: blueprint.primary_color,
    accent_color: blueprint.accent_color,
    price_badge_color: blueprint.primary_color,
    discount_badge_bg: blueprint.primary_color,
    grid_border_color: blueprint.accent_color,
    grid_bg: blueprint.primary_color,
    product_area_background_color: blueprint.primary_color,
    card_bg: "#FFFFFF",
    footer_bg: blueprint.primary_color,
    footer_text_color: "#FFFFFF",
    footer_accent_color: blueprint.accent_color,
  })

  return NextResponse.json({
    ...blueprint,
    defaultCopy,
    supportedLanguages: languages,
    hero_image_url: heroImageUrl(blueprint.slug, blueprint.hero_image_prompt),
    product_slots: productSlots,
    color_palette: {
      primary: blueprint.primary_color,
      accent: blueprint.accent_color,
    },
    style_json: buildPaletteWrapper({
      palette: fallbackStyle,
      source: "fallback",
      confidence_score: 0.35,
      warnings: ["hero-image-analysis-pending"],
    }),
  })
}

export const POST = withLogging(withNoStore(generateTemplate))
