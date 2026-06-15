import { stripJsonFence, validateFlyerCopy, type CopyResult } from "@/lib/ai-lab/copy-validation"

// OpenAI provider for AI Lab. Text (copy + palette + layout) via Chat Completions with
// JSON mode; optional hero image via the Images API (premium / AI Pass only).
// Keys are read server-side only (never exposed to the client).

const OPENAI_CHAT_URL = "https://api.openai.com/v1/chat/completions"
const OPENAI_IMAGE_URL = "https://api.openai.com/v1/images/generations"

const SYSTEM_PROMPT =
  "You are an expert Indian supermarket flyer designer. Respond ONLY with a single valid JSON object matching the schema in the user message. No markdown, no code fences, no commentary."

function apiKey() {
  return process.env.OPENAI_API_KEY
}

export function openAIConfigured() {
  return Boolean(apiKey())
}

export async function generateFlyerCopyOpenAI(prompt: string, model = "gpt-4o-mini"): Promise<CopyResult> {
  const key = apiKey()
  if (!key) throw new Error("OPENAI_API_KEY is not configured")

  const response = await fetch(OPENAI_CHAT_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.8,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: prompt },
      ],
    }),
  })

  if (!response.ok) {
    const details = await response.text().catch(() => "")
    throw new Error(`OpenAI text generation failed: ${response.status} ${details}`.trim())
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>
  }
  const rawText = data.choices?.[0]?.message?.content
  if (!rawText) throw new Error("OpenAI returned an empty text response")

  let parsed: unknown
  try {
    parsed = JSON.parse(stripJsonFence(rawText))
  } catch {
    throw new Error("OpenAI returned invalid JSON")
  }

  return validateFlyerCopy(parsed, rawText, "OpenAI")
}

/**
 * Premium-only hero image. Returns a data URL or remote URL, or null on any
 * failure so the caller can fall back to a themed/template hero.
 */
export async function generateHeroImageOpenAI(prompt: string, model = "gpt-image-1"): Promise<string | null> {
  const key = apiKey()
  if (!key) return null

  try {
    const response = await fetch(OPENAI_IMAGE_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model,
        prompt,
        size: "1536x1024",
        n: 1,
      }),
    })

    if (!response.ok) return null

    const data = (await response.json()) as {
      data?: Array<{ b64_json?: string; url?: string }>
    }
    const first = data.data?.[0]
    if (first?.b64_json) return `data:image/png;base64,${first.b64_json}`
    if (first?.url) return first.url
    return null
  } catch {
    return null
  }
}
