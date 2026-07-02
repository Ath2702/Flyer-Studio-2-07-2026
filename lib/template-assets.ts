import type { HeroSource, Lang } from "@/lib/types"

export const HERO_PROMPT_SUFFIX = "cinematic supermarket flyer banner, vibrant, photo-realistic, professional advertising"

// Hero images are stored separately per language so Marathi art never gets mixed
// into the English flat folder/bucket. Local assets live under
// `public/templates/hero/` (English) and `public/templates/hero/mr/` (Marathi);
// the Supabase equivalents are the public buckets below.
export const HERO_BUCKET_BY_LANGUAGE: Record<Lang, string> = {
  en: "header-images-en",
  hi: "header-images-hi",
  mr: "header-images-mr",
}

/** Public path for a local hero PNG, routed to the language-specific folder. */
export function localHeroPath(slug: string, lang: Lang = "en"): string {
  if (lang === "hi") return `/templates/hero/hi/${slug}.png`
  return lang === "mr" ? `/templates/hero/mr/${slug}.png` : `/templates/hero/${slug}.png`
}

// Flat public bucket used for the slug-based hero convention: uploading
// `header-images/<slug>.png` makes a template's hero update with no SQL change.
export const HERO_PUBLIC_BUCKET = "header-images"

/**
 * Convention URL for a template's hero by slug:
 *   {SUPABASE_URL}/storage/v1/object/public/header-images/{slug}.png
 * Returns null when the Supabase URL is unconfigured. Whether the file actually
 * exists is verified at load time (the card hides itself if it 404s).
 */
export function supabaseSlugHeroUrl(slug: string): string | null {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!base || !slug) return null
  return `${base.replace(/\/$/, "")}/storage/v1/object/public/${HERO_PUBLIC_BUCKET}/${encodeURIComponent(slug)}.png`
}

// Editor-display size for hero images. The canvas renders the hero at ~600-800px
// wide; 1600px covers retina + moderate zoom. A 1600px WebP is ~150-300 KB versus a
// multi-MB 3840x2160 PNG original — this is what makes the editor open fast.
const EDITOR_HERO_QUERY = "width=1600&quality=82&format=webp"

/**
 * Rewrites a Supabase Storage hero URL to a smaller, editor-sized render so the
 * editor loads fast. Full-resolution originals are still used for EXPORT (the hero
 * <img> carries the original in data-export-src). Non-Supabase URLs (Pollinations,
 * local /templates/hero, data:) are returned unchanged.
 */
export function resolveEditorHeroUrl(url: string | null | undefined): string | null {
  const raw = url?.trim()
  if (!raw) return null
  if (raw.startsWith("data:")) return raw

  let parsed: URL
  try {
    parsed = new URL(raw)
  } catch {
    return raw // relative/local path (e.g. /templates/hero/...) — leave as-is
  }

  const marker = "/storage/v1/object/public/"
  const markerIndex = parsed.pathname.indexOf(marker)
  if (markerIndex < 0) return raw // not a Supabase public-object URL (e.g. Pollinations)

  const objectPath = parsed.pathname.slice(markerIndex + marker.length)
  if (!objectPath) return raw

  parsed.pathname = `/storage/v1/render/image/public/${objectPath}`
  parsed.search = EDITOR_HERO_QUERY
  return parsed.toString()
}

export function seedFromPrompt(prompt: string): number {
  const hash = Array.from(prompt).reduce((value, character) => ((value << 5) - value + character.charCodeAt(0)) | 0, 0)
  return Math.abs(hash) % 1_000_000
}

export function pollinationsSource(prompt: string, seed = seedFromPrompt(prompt)): Extract<HeroSource, { kind: "pollinations" }> {
  return { kind: "pollinations", prompt, seed }
}

export function pollinationsUrl(source: Extract<HeroSource, { kind: "pollinations" }>): string {
  const encoded = encodeURIComponent(`${source.prompt}, ${HERO_PROMPT_SUFFIX}`)
  return `https://image.pollinations.ai/prompt/${encoded}?width=1200&height=600&nologo=true&seed=${source.seed}`
}

export function pollinationsPreviewUrl(source: Extract<HeroSource, { kind: "pollinations" }>): string {
  return pollinationsUrl(source)
}

export function resolveHeroUrl(source: HeroSource): string {
  if (source.kind === "pollinations") return pollinationsUrl(source)
  if (source.kind === "upload") return source.data_url
  if (source.kind === "url") return source.url
  if (source.kind === "local") return `/templates/hero/${source.slug}.png`
  return ""
}

export function resolveHeroPreviewUrl(source: HeroSource): string {
  if (source.kind === "pollinations") return pollinationsPreviewUrl(source)
  if (source.kind === "upload") return source.data_url
  if (source.kind === "url") return source.url
  if (source.kind === "local") return `/templates/hero/${source.slug}.png`
  return ""
}

export function resolveHeroFallbackUrl(source?: HeroSource): string | null {
  if (source?.kind === "pollinations") {
    return pollinationsUrl(source)
  }
  if (source?.kind === "local" && source.fallback) {
    return pollinationsUrl(source.fallback)
  }
  return null
}
