import type { CopyResult } from "@/lib/ai-lab/copy-validation"
import {
  generateFlyerCopy as geminiGenerateFlyerCopy,
  generateHeroImage as geminiGenerateHeroImage,
  generateHeroImageNanoBanana,
} from "@/lib/ai-lab/gemini-client"
import { generateFlyerCopyOpenAI, openAIConfigured } from "@/lib/ai-lab/openai-client"

// Provider abstraction so the AI model stays swappable without touching the route.
// Selection order: explicit AI_LAB_PROVIDER env -> OpenAI if keyed -> Gemini fallback.
//
// Tiering (set per-request from the user's entitlement):
//   - "standard" (Pro)            -> cheaper text model
//   - "premium"  (Pro + AI Pass)  -> stronger text model
// Paid hero image generation is controlled separately by allowAIImage after the
// route checks opt-in, entitlement, and the monthly image cap.

export type AILabTier = "standard" | "premium"
export type AILabProvider = "openai" | "gemini"
export const AI_IMAGE_GENERATION_ERROR = "AI image could not be generated. Try again or uncheck premium image."

const STANDARD_OPENAI_MODEL = process.env.AI_LAB_OPENAI_MODEL_STANDARD || "gpt-4o-mini"
const PREMIUM_OPENAI_MODEL = process.env.AI_LAB_OPENAI_MODEL_PREMIUM || "gpt-4o"

export function resolveCopyProvider(): AILabProvider {
  const forced = process.env.AI_LAB_PROVIDER?.toLowerCase()
  if (forced === "gemini") return "gemini"
  if (forced === "openai") return "openai"
  if (openAIConfigured()) return "openai"
  return "gemini"
}

export function modelForTier(tier: AILabTier): string {
  return tier === "premium" ? PREMIUM_OPENAI_MODEL : STANDARD_OPENAI_MODEL
}

export async function generateFlyerCopy(prompt: string, opts: { tier: AILabTier }): Promise<CopyResult> {
  if (resolveCopyProvider() === "openai") {
    return generateFlyerCopyOpenAI(prompt, modelForTier(opts.tier))
  }
  return geminiGenerateFlyerCopy(prompt)
}

export async function generateHeroImage(
  imagePrompt: string,
  opts: { tier: AILabTier; allowAIImage: boolean }
): Promise<string> {
  // When the user explicitly asks for the paid AI image, the caller has already
  // checked entitlement and monthly caps. Do not silently fall back to the free
  // hero if the provider fails; the UI must show a clear retry/uncheck message.
  if (opts.allowAIImage) {
    const url = await generateHeroImageNanoBanana(imagePrompt)
    if (url) return url
    throw new Error(AI_IMAGE_GENERATION_ERROR)
  }
  return geminiGenerateHeroImage(imagePrompt)
}
