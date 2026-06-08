import type { HeroSource } from "@/lib/types"

export const HERO_PROMPT_SUFFIX = "cinematic supermarket flyer banner, vibrant, photo-realistic, professional advertising"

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
  if (source?.kind === "local" && source.fallback) {
    return pollinationsUrl(source.fallback)
  }
  return null
}
