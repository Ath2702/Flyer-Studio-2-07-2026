import { stripJsonFence, validateFlyerCopy, type CopyResult } from "@/lib/ai-lab/copy-validation"
import { fetchWithTimeout } from "@/lib/server/fetch-timeout"

// Model names are env-overridable so a Google model deprecation is a .env change, not a code fix.
// Text: gemini-1.5-flash was retired; gemini-2.5-flash-lite is the cheapest current model and is
// plenty for short JSON flyer copy (light task = cheap model).
// Image (heavy task): default to Gemini 3.1 Flash Image for higher-resolution 16:9
// hero output. Set GEMINI_IMAGE_MODEL to override, or gemini-3-pro-image for max
// quality on special campaigns.
const TEXT_MODEL = process.env.GEMINI_TEXT_MODEL || "gemini-2.5-flash-lite"
const IMAGE_MODEL = process.env.GEMINI_IMAGE_MODEL || "gemini-3.1-flash-image"
const IMAGE_SIZE = process.env.GEMINI_IMAGE_SIZE || "2K"
const TEXT_MODEL_URL = `https://generativelanguage.googleapis.com/v1beta/models/${TEXT_MODEL}:generateContent`
const IMAGE_MODEL_URL = `https://generativelanguage.googleapis.com/v1beta/models/${IMAGE_MODEL}:generateContent`

function apiKey() {
  return process.env.GEMINI_API_KEY
}

function logImageDiagnostic(event: string, data: Record<string, unknown>) {
  if (process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_DEV_PREVIEW === "1") {
    console.info(`[AI Lab image] ${event}`, data)
  }
}

function imageConfig() {
  const image: { aspectRatio: string; imageSize?: string } = { aspectRatio: "16:9" }
  if (IMAGE_MODEL.startsWith("gemini-3")) image.imageSize = IMAGE_SIZE
  return image
}

export async function generateFlyerCopy(prompt: string): Promise<CopyResult> {
  const key = apiKey()
  if (!key) throw new Error("GEMINI_API_KEY is not configured")

  const response = await fetchWithTimeout(`${TEXT_MODEL_URL}?key=${encodeURIComponent(key)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.8,
      },
    }),
  })

  if (!response.ok) {
    const details = await response.text().catch(() => "")
    throw new Error(`Gemini text generation failed: ${response.status} ${details}`.trim())
  }

  const data = await response.json() as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> }
  const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text
  if (!rawText) throw new Error("Gemini returned an empty text response")

  let parsed: unknown
  try {
    parsed = JSON.parse(stripJsonFence(rawText))
  } catch {
    throw new Error("Gemini returned invalid JSON")
  }

  return validateFlyerCopy(parsed, rawText, "Gemini")
}

function pollinationsUrl(imagePrompt: string) {
  const seed = Math.floor(Math.random() * 1_000_000)
  return `https://image.pollinations.ai/prompt/${encodeURIComponent(imagePrompt)}?width=1344&height=756&nologo=true&seed=${seed}`
}

// Free hero for the standard tier (no per-image cost). Used as the fallback when the
// premium Nano Banana path is unavailable.
export async function generateHeroImage(imagePrompt: string): Promise<string> {
  const url = pollinationsUrl(imagePrompt)
  logImageDiagnostic("free hero generated", {
    provider: "pollinations",
    providerResponseStatus: "not-called",
    generatedImagePresent: Boolean(url),
    generatedImageKind: "url",
  })
  return url
}

// Premium hero via Google Nano Banana. Returns a data URL, or null on failure so
// the caller can surface the explicit checked-image error.
export async function generateHeroImageNanoBanana(imagePrompt: string): Promise<string | null> {
  const key = apiKey()
  if (!key) {
    logImageDiagnostic("provider response", {
      provider: "gemini-nano-banana",
      model: IMAGE_MODEL,
      providerResponseStatus: "missing-api-key",
      generatedImagePresent: false,
    })
    return null
  }

  try {
    const response = await fetchWithTimeout(
      `${IMAGE_MODEL_URL}?key=${encodeURIComponent(key)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: imagePrompt }] }],
          generationConfig: {
            responseModalities: ["IMAGE"],
            imageConfig: imageConfig(),
          },
        }),
      },
      45_000 // image gen is slower; allow more headroom than the default
    )

    if (!response.ok) {
      logImageDiagnostic("provider response", {
        provider: "gemini-nano-banana",
        model: IMAGE_MODEL,
        providerResponseStatus: response.status,
        generatedImagePresent: false,
      })
      return null
    }

    const data = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ inlineData?: { mimeType?: string; data?: string } }> } }>
    }
    const parts = data.candidates?.[0]?.content?.parts ?? []
    const inline = parts.find((part) => part.inlineData?.data)?.inlineData
    logImageDiagnostic("provider response", {
      provider: "gemini-nano-banana",
      model: IMAGE_MODEL,
      providerResponseStatus: response.status,
      generatedImagePresent: Boolean(inline?.data),
      generatedImageKind: inline?.data ? "data-url" : null,
    })
    if (inline?.data) {
      return `data:${inline.mimeType || "image/png"};base64,${inline.data}`
    }
    return null
  } catch (error) {
    logImageDiagnostic("provider response", {
      provider: "gemini-nano-banana",
      model: IMAGE_MODEL,
      providerResponseStatus: "threw",
      generatedImagePresent: false,
      errorName: error instanceof Error ? error.name : "unknown",
    })
    return null
  }
}
