// The extensible language registry. Add entries here to support new languages globally.
// Component and prompt code should read from this registry instead of hardcoding choices.
export interface SupportedLanguage {
  code: string
  label: string
  label_en: string
  rtl: boolean
  regions: string[]
}

export const SUPPORTED_LANGUAGES: SupportedLanguage[] = [
  { code: "en", label: "English", label_en: "English", rtl: false, regions: [] },
  { code: "hi", label: "हिन्दी", label_en: "Hindi", rtl: false, regions: ["IN"] },
  { code: "mr", label: "मराठी", label_en: "Marathi", rtl: false, regions: ["IN"] },
]

export function getLanguagesForRegion(country_code: string): SupportedLanguage[] {
  const region = country_code.trim().toUpperCase()
  const languages = SUPPORTED_LANGUAGES.filter((language) => language.regions.length === 0 || language.regions.includes(region))
  return languages.some((language) => language.code === "en")
    ? languages
    : [SUPPORTED_LANGUAGES[0], ...languages]
}

export function getSupportedLanguage(code: string): SupportedLanguage | undefined {
  return SUPPORTED_LANGUAGES.find((language) => language.code === code)
}
