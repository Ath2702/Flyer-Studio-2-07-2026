// OPTIONAL, constrained palette correction via Gemini.
// This never does free generation: it may only nudge the deterministic palette's
// brand roles, every suggestion is validated to be a real hex within a bounded
// distance of the deterministic value, and any failure falls back to the
// deterministic palette unchanged. Self-contained so the feature stays isolated
// from lib/ai-lab.

import type { TemplateStyle } from "@/lib/types"
import { hexToRgb, normalizeHex } from "./contrast"
import type { PaletteWrapper } from "./wrapper"

// Only brand-driven roles may be adjusted; retail conventions (white cards, sale
// red, green discount) are intentionally NOT correctable here.
const CORRECTABLE_ROLES = [
  "primary_color",
  "accent_color",
  "grid_border_color",
  "grid_bg",
  "footer_bg",
  "footer_accent_color",
] as const

const MAX_CHANNEL_DELTA = 80 // reject "corrections" that are really new colours

function withinBounds(original: string, candidate: string): boolean {
  const a = hexToRgb(original)
  const b = hexToRgb(candidate)
  return (
    Math.abs(a.r - b.r) <= MAX_CHANNEL_DELTA &&
    Math.abs(a.g - b.g) <= MAX_CHANNEL_DELTA &&
    Math.abs(a.b - b.b) <= MAX_CHANNEL_DELTA
  )
}

function buildPrompt(palette: TemplateStyle, extracted: string[]): string {
  return [
    "You are a palette CORRECTION tool for Indian retail flyers, not a generator.",
    "Given a deterministic palette and the hero's extracted colours, you may only",
    "slightly adjust the listed roles for better harmony/legibility. Keep each",
    "adjusted colour close to the original (small change only). Return STRICT JSON",
    `with only these optional keys: ${CORRECTABLE_ROLES.join(", ")}. Each value must`,
    "be a #RRGGBB hex string. Omit a key to leave it unchanged. No prose.",
    `Extracted hero colours: ${extracted.join(", ") || "none"}`,
    `Current palette: ${JSON.stringify(palette)}`,
  ].join(" ")
}

interface GeminiReviewResult {
  palette: TemplateStyle
  warnings: string[]
  changed: boolean
}

// Returns the (possibly) corrected palette. On missing key, network error, or
// invalid/out-of-bounds output it returns the input palette unchanged.
export async function reviewPaletteWithGemini(
  wrapper: PaletteWrapper,
  options: { apiKey?: string; signal?: AbortSignal; fetchImpl?: typeof fetch } = {}
): Promise<GeminiReviewResult> {
  const apiKey = options.apiKey ?? process.env.GEMINI_API_KEY
  const doFetch = options.fetchImpl ?? fetch
  if (!apiKey) {
    return { palette: wrapper.palette, warnings: ["gemini-skipped-no-key"], changed: false }
  }

  try {
    const res = await doFetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-lite:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: options.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: buildPrompt(wrapper.palette, wrapper.extracted_colors) }] }],
          generationConfig: { temperature: 0, responseMimeType: "application/json" },
        }),
      }
    )
    if (!res.ok) return { palette: wrapper.palette, warnings: ["gemini-http-error"], changed: false }
    const data = (await res.json()) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> }
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? ""
    const suggestion = JSON.parse(text) as Record<string, unknown>
    return applyConstrainedSuggestion(wrapper.palette, suggestion)
  } catch {
    return { palette: wrapper.palette, warnings: ["gemini-review-failed"], changed: false }
  }
}

// Exported for testing — validates a raw suggestion against the constraints.
export function applyConstrainedSuggestion(
  palette: TemplateStyle,
  suggestion: Record<string, unknown>
): GeminiReviewResult {
  const next: TemplateStyle = { ...palette }
  const warnings: string[] = []
  let changed = false

  for (const role of CORRECTABLE_ROLES) {
    const raw = suggestion[role]
    if (typeof raw !== "string") continue
    if (!/^#?[0-9a-fA-F]{6}$/.test(raw.trim())) {
      warnings.push(`gemini-rejected-${role}-invalid`)
      continue
    }
    const candidate = normalizeHex(raw)
    const original = palette[role]
    if (!withinBounds(original, candidate)) {
      warnings.push(`gemini-rejected-${role}-out-of-bounds`)
      continue
    }
    if (candidate !== original) {
      next[role] = candidate
      changed = true
    }
  }

  return { palette: next, warnings, changed }
}
