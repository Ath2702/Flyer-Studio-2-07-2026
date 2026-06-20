// The `style_json` wrapper persisted on templates/flyers. It carries the
// provenance of an auto-generated palette alongside the flat TemplateStyle so
// the rest of the app (which consumes a flat palette) keeps working unchanged.

import type { TemplateStyle } from "@/lib/types"
import { normalizeHex } from "./contrast"

export type PaletteSource = "auto_v1" | "auto_v1_gemini" | "manual" | "template_default"

export interface PaletteWrapper {
  palette_source: PaletteSource
  extracted_colors: string[]
  palette: TemplateStyle
  confidence_score: number
  warnings: string[]
}

export function isPaletteWrapper(value: unknown): value is PaletteWrapper {
  return (
    !!value &&
    typeof value === "object" &&
    "palette" in (value as Record<string, unknown>) &&
    typeof (value as Record<string, unknown>).palette === "object" &&
    (value as Record<string, unknown>).palette !== null
  )
}

export interface BuildWrapperInput {
  palette: TemplateStyle
  extracted_colors?: string[]
  confidence_score?: number
  warnings?: string[]
  source?: PaletteSource
}

export function buildPaletteWrapper(input: BuildWrapperInput): PaletteWrapper {
  return {
    palette_source: input.source ?? "auto_v1",
    extracted_colors: (input.extracted_colors ?? []).map(normalizeHex),
    palette: input.palette,
    confidence_score: clampScore(input.confidence_score ?? 0),
    warnings: [...(input.warnings ?? [])],
  }
}

function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 0
  if (value < 0) return 0
  if (value > 1) return 1
  return value
}

// Pulls the flat palette out of either a wrapper or an already-flat style.
// Returns a partial so the caller can merge it over its defaults — this keeps
// `wrapper.ts` free of any dependency on the default-palette module (no cycles).
export function unwrapPalette(
  value: PaletteWrapper | Partial<TemplateStyle> | null | undefined
): Partial<TemplateStyle> {
  if (!value) return {}
  if (isPaletteWrapper(value)) return value.palette
  return value as Partial<TemplateStyle>
}
