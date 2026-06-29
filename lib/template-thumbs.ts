// Tiny thumbnail accessors for the templates browser.
// Real source of truth = scripts/build-template-thumbnails.mjs, which writes
// 400x225 WebP variants into public/templates/thumbs/ and a blur-data-URL map
// into lib/generated/template-thumb-map.json. The script runs from predev
// and prebuild, so the map is always current at runtime.

import thumbMap from "@/lib/generated/template-thumb-map.json"
import type { Lang } from "@/lib/types"

type ThumbLang = Lang | "en"

const MAP = thumbMap as Record<ThumbLang, Record<string, string>>

/** Public URL for a pre-baked WebP thumbnail of a template hero, or null. */
export function localThumbnailPath(slug: string, lang: Lang | undefined): string | null {
  if (!slug) return null
  const key: ThumbLang = lang === "mr" ? "mr" : lang === "hi" ? "hi" : "en"
  const langMap = MAP[key] ?? MAP.en ?? {}
  if (!langMap[slug]) {
    // Fall through to English thumb when a language variant isn't generated yet.
    const enMap = MAP.en ?? {}
    if (!enMap[slug]) return null
    return `/templates/thumbs/${slug}.webp`
  }
  return `/templates/thumbs/${key === "en" ? "" : `${key}/`}${slug}.webp`
}

/** base64 blurDataURL for placeholder="blur" on a template hero, or null. */
export function templateBlurDataUrl(slug: string, lang: Lang | undefined): string | null {
  if (!slug) return null
  const key: ThumbLang = lang === "mr" ? "mr" : lang === "hi" ? "hi" : "en"
  return MAP[key]?.[slug] ?? MAP.en?.[slug] ?? null
}
