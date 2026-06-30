// Hero Palette Engine v2 — resolution/decision layer.
//
// This module decides WHEN a hero-extracted palette should be (re)generated and
// classifies WHERE the active palette came from, so the editor can:
//   - auto-apply a hero palette for a freshly opened template, but
//   - never silently overwrite a user override or an explicitly curated palette.
//
// The actual colour extraction lives in `lib/palette` (extract → selectPaletteRoles).
// Keeping the decision logic pure here makes it unit-testable without a browser.

import { extractSwatches, type ExtractOptions } from "@/lib/palette/extract"
import { selectPaletteRoles, type PaletteRoleReport, type RoleOptions } from "@/lib/palette/roles"
import { isPaletteWrapper, type PaletteSource } from "@/lib/palette/wrapper"
import {
  hasCustomColor,
  resolveTemplate,
  resolveTemplateStyle,
  templateDefaultFooterBackground,
  templateDefaultGridBackground,
} from "@/lib/flyer/palette-resolver"
import type { FlyerZones, TemplateDefinition, TemplateStyle } from "@/lib/types"

// Logical precedence buckets used by the engine + debug report. Distinct from the
// persisted `PaletteSource` strings on the wrapper (which this maps from).
export type LogicalPaletteSource =
  | "user"
  | "template_curated"
  | "hero_extracted"
  | "family_fallback"
  | "safe_fallback"

// Wrapper sources that represent an intentional, human-or-admin-curated palette
// that must win over (and suppress) automatic hero extraction.
const CURATED_WRAPPER_SOURCES: PaletteSource[] = ["manual", "template_default", "auto_v1_gemini"]
// Wrapper sources that are themselves hero extractions (already up to date).
const HERO_WRAPPER_SOURCES: PaletteSource[] = ["hero-auto", "auto_v1"]

export function classifyPaletteSource(styleJson: unknown): LogicalPaletteSource {
  if (!isPaletteWrapper(styleJson)) {
    // A flat TemplateStyle (or nothing) means the resolver will fall back to the
    // template family / curated-flat colours.
    return "family_fallback"
  }
  const source = (styleJson as { palette_source?: PaletteSource }).palette_source
  if (source && CURATED_WRAPPER_SOURCES.includes(source)) return "template_curated"
  if (source && HERO_WRAPPER_SOURCES.includes(source)) return "hero_extracted"
  if (source === "fallback") return "safe_fallback"
  // An unknown wrapper with palette_custom is still an intentional saved palette.
  return "template_curated"
}

export interface RegenerateDecision {
  regenerate: boolean
  reason: string
  heroSrc: string | null
  source: LogicalPaletteSource
}

export function heroPaletteImageHash(heroSrc: string): string {
  return `hero-url:${heroSrc}`
}

/**
 * Decide whether a hero-extracted palette should be generated for these zones.
 *
 * Regenerate ONLY when there is a hero image AND the flyer is still on its raw
 * template style (no PaletteWrapper saved yet). The moment a palette is applied,
 * saved, hand-curated, or user-edited-into a wrapper, this returns false — so an
 * auto extraction can never clobber a user override or a curated template palette.
 */
export function describeRegenerateDecision(
  zones: FlyerZones | null | undefined,
  templateOverride?: TemplateDefinition | null
): RegenerateDecision {
  const heroSrc = zones?.hero?.backgroundImage ?? null
  const source = classifyPaletteSource(zones?.style_json)
  const wrapper = isPaletteWrapper(zones?.style_json) ? zones.style_json : null

  if (!zones) return { regenerate: false, reason: "no zones", heroSrc, source }
  if (!heroSrc) return { regenerate: false, reason: "no hero image to extract from", heroSrc, source }
  if (
    zones.productGrid.productAreaBackgroundManualOverride === true ||
    zones.footer.footerBackgroundManualOverride === true ||
    (!wrapper && (zones.productGrid.productAreaBackgroundOverride === true || zones.footer.footerBackgroundOverride === true))
  ) {
    return {
      regenerate: false,
      reason: "explicit grid/footer surface override present - auto extraction suppressed to protect it",
      heroSrc,
      source,
    }
  }
  if (wrapper) {
    if (source === "hero_extracted" || source === "safe_fallback") {
      if ((wrapper.confidence_score ?? 0) < 0.5) {
        return {
          regenerate: true,
          reason: "low confidence hero palette - regenerate from the current hero",
          heroSrc,
          source,
        }
      }
      if (wrapper.palette_image_hash !== heroPaletteImageHash(heroSrc)) {
        return {
          regenerate: true,
          reason: "hero image changed since palette generation - regenerate from the current hero",
          heroSrc,
          source,
        }
      }
    }
    return {
      regenerate: false,
      reason: `palette already established (${source}) - auto extraction suppressed to protect it`,
      heroSrc,
      source,
    }
  }
  const template = resolveTemplate(zones, templateOverride)
  if (template) {
    const style = resolveTemplateStyle(zones, template)
    const gridAlreadyCustomized = hasCustomColor(
      zones.productGrid.productAreaBackground,
      templateDefaultGridBackground(template, style),
      style.grid_bg
    )
    const footerAlreadyCustomized = hasCustomColor(
      zones.footer.backgroundColor,
      templateDefaultFooterBackground(template, style),
      style.footer_bg
    )
    if (gridAlreadyCustomized || footerAlreadyCustomized) {
      return {
        regenerate: false,
        reason: "grid/footer already differ from the template default - treating as customized, not raw",
        heroSrc,
        source,
      }
    }
  }
  return {
    regenerate: true,
    reason: "fresh template hero with only flat/family style - extract from the hero",
    heroSrc,
    source,
  }
}

export function shouldRegenerateHeroPalette(
  zones: FlyerZones | null | undefined,
  templateOverride?: TemplateDefinition | null
): boolean {
  return describeRegenerateDecision(zones, templateOverride).regenerate
}

export interface HeroPaletteDescription {
  palette: TemplateStyle
  report: PaletteRoleReport
  confidence_score: number
  warnings: string[]
}

/**
 * Dev/debug + test helper: run the full extract → role-selection pipeline on raw
 * RGBA pixels and return the chosen palette plus the decision report (extracted
 * colours, per-role winner, and why footer_bg / grid_border were selected).
 */
export function describeHeroPalette(
  pixels: ArrayLike<number>,
  options: ExtractOptions & RoleOptions = {}
): HeroPaletteDescription {
  const swatches = extractSwatches(pixels, options)
  const { palette, report, confidence_score, warnings } = selectPaletteRoles(swatches, options)
  return { palette, report, confidence_score, warnings }
}
