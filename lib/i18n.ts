"use client"

import { useEditorStore } from "@/lib/editor-store"
import type { Lang, TemplateCopyBlock } from "@/lib/types"

const DEVANAGARI_TO_WESTERN: Record<string, string> = {
  "०": "0",
  "१": "1",
  "२": "2",
  "३": "3",
  "४": "4",
  "५": "5",
  "६": "6",
  "७": "7",
  "८": "8",
  "९": "9",
}

const UNIT_MR: Record<string, string> = {
  kg: "किलो",
  g: "ग्रॅम",
  gm: "ग्रॅम",
  gram: "ग्रॅम",
  grams: "ग्रॅम",
  ml: "मिली",
  l: "लिटर",
  litre: "लिटर",
  liter: "लिटर",
  litres: "लिटर",
  liters: "लिटर",
  pack: "पॅक",
  pkt: "पॅक",
  pcs: "नग",
  piece: "नग",
  pieces: "नग",
  dozen: "डझन",
  bottle: "बाटली",
  box: "बॉक्स",
}

export type { Lang }

export function normalizeWesternNumerals(value: string) {
  return value.replace(/[०-९]/g, (digit) => DEVANAGARI_TO_WESTERN[digit] ?? digit)
}

export function pickLang<T>(value: T | undefined, marathiValue: T | undefined | null, lang: Lang): T | undefined {
  if (lang === "mr" && marathiValue) return marathiValue
  return value
}

export function useLang(): Lang {
  return useEditorStore((state) => state.currentLanguage)
}

export function localizeUnit(unit: string | null | undefined, lang: Lang): string {
  if (!unit) return ""

  const westernUnit = normalizeWesternNumerals(unit)
  if (lang === "en") return westernUnit

  return westernUnit.replace(/\b([a-zA-Z]+)\b/g, (match) => UNIT_MR[match.toLowerCase()] ?? match)
}

export function resolveCopy(
  template: { defaultCopy?: { en?: Partial<TemplateCopyBlock>; mr?: Partial<TemplateCopyBlock> } } | null | undefined,
  override: Record<string, string> | undefined,
  lang: Lang,
  key: string
): string {
  const overrideKey = `${lang}:${key}`
  if (override && Object.prototype.hasOwnProperty.call(override, overrideKey)) {
    return override[overrideKey] ?? ""
  }

  const block = template?.defaultCopy?.[lang] ?? template?.defaultCopy?.en
  const value = block?.[key]
  return typeof value === "string" ? normalizeWesternNumerals(value) : ""
}

export function fontClassFor(lang: Lang): string {
  return lang === "mr"
    ? "font-[var(--font-devanagari)] [&_*]:font-[var(--font-devanagari)]"
    : "font-[var(--font-geist-sans)]"
}

export function exportFilename(title: string | null | undefined, lang: Lang, extension: "png" | "jpg" | "jpeg" | "pdf") {
  const stem =
    title
      ?.trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "alphenta-flyer"

  return `${stem}-${lang}.${extension}`
}
