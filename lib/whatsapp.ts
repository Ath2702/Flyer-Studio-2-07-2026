import type { Lang } from "@/lib/types"

export function buildWhatsAppShareLink(title: string, publicUrl: string) {
  return `https://wa.me/?text=${encodeURIComponent(`${title} — ${publicUrl}`)}`
}

export function buildWhatsAppExportFilename(title: string, lang: Lang) {
  const stem =
    title
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "alphenta-flyer"

  return `${stem}-${lang}.png`
}
