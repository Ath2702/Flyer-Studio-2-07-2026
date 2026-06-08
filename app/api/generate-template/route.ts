import { NextRequest, NextResponse } from "next/server"

import { MARATHI_CTA } from "@/lib/marathi-copy-bank"
import type { Lang, TemplateCopyBlock } from "@/lib/types"

export const runtime = "edge"

interface GenerateRequest {
  theme: string
  productSlots?: number
  targetLanguages?: Lang[]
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
  return value.includes("mr") ? ["en", "mr"] : ["en"]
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

export async function POST(req: NextRequest) {
  const { theme, productSlots = 6, targetLanguages } = (await req.json()) as GenerateRequest
  const languages = normalizeTargetLanguages(targetLanguages)
  const includeMarathi = languages.includes("mr")

  if (!theme?.trim()) {
    return NextResponse.json({ error: "Theme required" }, { status: 400 })
  }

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

  const geminiRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`, {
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

  if (!geminiRes.ok) {
    const details = await geminiRes.text()
    return NextResponse.json({ error: "Gemini error", details }, { status: 502 })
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
  })
}
