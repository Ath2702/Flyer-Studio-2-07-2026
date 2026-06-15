// Deterministic AI hero language locking.
//
// The default flyer language is English. The AI hero image must not bake in
// uncontrolled regional-language (Hindi/Marathi/Devanagari/Gujarati) product
// labels. Actual flyer text/product names are rendered by the app, so the image
// should prefer blank-label generic packaging.

export type FlyerLanguage = "en" | "mr"

export interface HeroLanguagePrompt {
  positive: string
  negative: string
}

/**
 * Coerce any app language code to the locked flyer language. Only an explicit
 * "mr" selects Marathi; everything else (including "hi" and unknown) stays
 * English, since the image avoids baked-in regional text either way and the app
 * renders the real localized copy separately.
 */
export function toFlyerLanguage(language: string | null | undefined): FlyerLanguage {
  return language === "mr" ? "mr" : "en"
}

export function buildLanguagePrompt(language: FlyerLanguage): HeroLanguagePrompt {
  if (language === "mr") {
    return {
      positive:
        "Flyer language: Marathi (app-rendered). Prefer no readable product-pack text. If any text appears, keep it minimal and controlled. Product names and flyer text are rendered by the app, so use generic blank-label product packaging in the hero.",
      negative:
        "No fake product labels. No random unreadable text. No fake brand names. No uncontrolled packaging text. No baked-in headline text inside the image; the app renders the Marathi title.",
    }
  }

  return {
    positive:
      "Flyer language: English (default). Use English-only display text if any text is rendered. Prefer clean generic blank-label product packaging with no readable product-pack text. Product names and flyer text are rendered by the app.",
    negative:
      "No Hindi text. No Marathi text. No Devanagari script. No Gujarati script. No regional-language product labels. No fake local-language product names. No unreadable fake text. No fake brand names. No random packaging text.",
  }
}
