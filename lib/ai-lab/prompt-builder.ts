import { getCurrencySymbol } from "@/lib/currency"
import { getSupportedLanguage } from "@/lib/ai-lab/languages"
import type {
  AILabContext,
  AILabGenerationResult,
  AILabHeroStyle,
  AILabImageDirection,
  AILabInputs,
  AILabMood,
  AILabOccasion,
  AILabStyle,
  AILabTextStyle,
  AILabVibe,
} from "@/lib/ai-lab/types"
import type { BasketItem, BasketWithItems } from "@/lib/baskets"
import type { StoreProfile } from "@/lib/store-profile"

type FestivalWindow = {
  month: number
  day_start: number
  day_end: number
  occasion: AILabOccasion
  indiaOnly?: boolean
}

const INDIAN_FESTIVAL_CALENDAR: FestivalWindow[] = [
  { month: 10, day_start: 20, day_end: 31, occasion: "diwali", indiaOnly: true },
  { month: 11, day_start: 1, day_end: 5, occasion: "diwali", indiaOnly: true },
  { month: 3, day_start: 1, day_end: 25, occasion: "holi", indiaOnly: true },
  { month: 3, day_start: 20, day_end: 31, occasion: "eid", indiaOnly: true },
  { month: 4, day_start: 1, day_end: 8, occasion: "eid", indiaOnly: true },
  { month: 1, day_start: 13, day_end: 16, occasion: "harvest-festival", indiaOnly: true },
  { month: 4, day_start: 13, day_end: 15, occasion: "harvest-festival", indiaOnly: true },
  { month: 8, day_start: 20, day_end: 31, occasion: "harvest-festival", indiaOnly: true },
  { month: 9, day_start: 1, day_end: 10, occasion: "harvest-festival", indiaOnly: true },
  { month: 10, day_start: 1, day_end: 15, occasion: "harvest-festival", indiaOnly: true },
  { month: 12, day_start: 20, day_end: 26, occasion: "christmas" },
  { month: 12, day_start: 28, day_end: 31, occasion: "new-year" },
  { month: 1, day_start: 1, day_end: 2, occasion: "new-year" },
]

const OCCASION_CONTEXT: Record<AILabOccasion, string> = {
  diwali: "Diwali is India's biggest shopping festival. Families stock up on sweets, snacks, gifts, cleaning products. Warm gold, deep red, and festive orange are the traditional colors. Use copy that feels celebratory and auspicious.",
  eid: "Eid celebrates community and generosity. Families buy dates, vermicelli, meat, and gifts. Green and gold are traditional. Copy should feel warm and community-focused.",
  "weekend-sale": "Weekend shoppers in India are bargain-conscious. They compare prices. Bold red and yellow trigger purchase urgency. Copy should feel like a limited-time opportunity.",
  "monsoon-fresh": "Monsoon season in India brings demand for hot beverages, packaged snacks, immunity products, and comfort food. Blues and greens with warm accents work well.",
  "school-season": "Back-to-school in India means families plan carefully. Budget-friendly messaging with organized, clean layouts build trust.",
  "daily-fresh": "Daily staples like atta, dal, rice, oil, and vegetables. Trust and freshness are the emotional drivers. Greens, whites, and warm earth tones.",
  "harvest-festival": "Pongal, Onam, Baisakhi, Lohri, and regional harvest festivals call for bright, joyful colors. Local language copy builds connection.",
  "month-end-savings": "Month-end is tight for Indian households. Empathetic copy acknowledging budget pressure with clear savings amounts converts well.",
  holi: "Holi is colorful, joyful, and social. Families buy snacks, sweets, beverages, and household supplies. Use playful color energy without making the flyer messy.",
  christmas: "Christmas shopping is warm, gifting-led, and family-focused. Red, green, gold, and clean festive contrast work well.",
  "new-year": "New Year shopping is energetic and optimistic. Use bold colors, fresh-start language, and limited-period urgency.",
  "summer-cool": "Summer demand rises for cold drinks, ice cream, hydration, sunscreen, and light foods. Bright cool colors and fun copy work well.",
  clearance: "Clearance flyers should feel urgent and unmistakably value-driven. Use clear savings cues, bold badges, and direct copy.",
}

const MOOD_CONTEXT: Record<AILabMood, { colors: string; tone: string }> = {
  "bold-bright": {
    colors: "Primary: #E53935 or #FF6F00. Accent: #FFD600. High contrast.",
    tone: "Energetic, urgent, ALL CAPS headlines",
  },
  "festive-warm": {
    colors: "Primary: #D4A017 or #B71C1C. Accent: #FF8F00. Warm gold tones.",
    tone: "Celebratory, auspicious, emotional",
  },
  "clean-minimal": {
    colors: "Primary: #1565C0. Accent: #00897B. Clean white space.",
    tone: "Trustworthy, organized, value-focused",
  },
  "premium-dark": {
    colors: "Primary: #212121. Accent: #FFD700. Sophisticated contrast.",
    tone: "Premium quality positioning",
  },
  "fresh-green": {
    colors: "Primary: #2E7D32. Accent: #F9A825. Natural freshness.",
    tone: "Fresh, healthy, natural",
  },
  "vibrant-fun": {
    colors: "Primary: #6A1B9A. Accent: #F57C00. High energy.",
    tone: "Fun, youthful, exciting deals",
  },
}

export const AI_LAB_HERO_IMAGE_RULE = `Create exactly one standalone 16:9 landscape supermarket flyer hero image.

Resolution target: 3840×2160 or high-resolution 16:9.

Full-bleed edge-to-edge hero artwork. No side bands, no white margins, no blurred borders, no footer, no product grid, no store name, no phone number, no address, no prices.

Keep all important title text inside the center-safe area with enough top, bottom, left, and right margin so it will not crop when used as a flyer hero.

The image is only the designed hero/header area. Product grid and footer will be added separately by the app.`

const STAPLE_TERMS = ["atta", "rice", "dal", "oil", "sugar", "salt", "flour", "wheat", "pulses", "toor", "moong", "chana"]
const FESTIVE_TERMS = ["sweet", "sweets", "mithai", "chocolate", "gift", "dry fruit", "dates"]
const SCHOOL_TERMS = ["notebook", "stationery", "school", "pencil", "pen", "lunch box"]
const MONSOON_TERMS = ["rain", "umbrella", "tea", "coffee", "soup", "pakoda", "snack"]
const SUMMER_TERMS = ["sunscreen", "cold drink", "cola", "juice", "ice cream", "lassi", "water bottle"]

export const AI_LAB_HERO_STYLE_OPTIONS: Array<{ value: AILabHeroStyle; label: string }> = [
  { value: "products-only", label: "Products only" },
  { value: "people-products", label: "People + products" },
  { value: "store-aisle", label: "Store aisle scene" },
]

export const AI_LAB_VIBE_OPTIONS: Array<{ value: AILabVibe; label: string }> = [
  { value: "big-discount-energy", label: "Big discount energy" },
  { value: "premium-clean", label: "Premium clean" },
  { value: "festival-colorful", label: "Festival colorful" },
  { value: "fresh-daily-essentials", label: "Fresh daily essentials" },
]

export const AI_LAB_TEXT_STYLE_OPTIONS: Array<{ value: AILabTextStyle; label: string }> = [
  { value: "bold-3d-retail-title", label: "Bold 3D retail title" },
  { value: "clean-modern-title", label: "Clean modern title" },
  { value: "minimal-no-text", label: "Minimal/no text" },
]

type HeroCategory =
  | "beauty"
  | "holi"
  | "snacks"
  | "pantry-staples"
  | "oil-ghee"
  | "dairy-breakfast"
  | "cleaning-home"
  | "monsoon"
  | "daily"
  | "festival"
  | "mixed-supermarket"
  | "general"

type DirectionDefaultsInput = {
  language: string
  promptHint?: string
  basketName?: string | null
  productNames?: string[]
  imageDirection?: Partial<AILabImageDirection> | null
}

const BEAUTY_TERMS = ["beauty", "women", "woman", "skincare", "skin care", "personal care", "hygiene", "cream", "lotion", "shampoo", "soap", "makeup", "cosmetic", "hair", "face wash", "deodorant"]
const HOLI_TERMS = ["holi", "gulal", "rang", "colour", "color", "thandai"]
const SNACK_TERMS = ["biscuit", "biscuits", "snack", "snacks", "chips", "namkeen", "cookie", "cookies", "wafer", "chocolate", "party"]
const OIL_GHEE_TERMS = ["oil", "ghee", "refined oil", "cooking oil", "mustard oil", "sunflower oil"]
const PANTRY_IMAGE_TERMS = ["atta", "rice", "dal", "flour", "wheat", "pulses", "toor", "moong", "chana", "sugar", "salt", "masala", "spices"]
const DAIRY_BREAKFAST_IMAGE_TERMS = ["milk", "curd", "butter", "cheese", "paneer", "bread", "jam", "corn flakes", "cereal", "breakfast"]
const CLEANING_HOME_TERMS = ["detergent", "cleaner", "floor cleaner", "dishwash", "soap powder", "phenyl", "home care", "toilet cleaner", "laundry"]
const MONSOON_IMAGE_TERMS = ["monsoon", "rain", "rainy", "barish", "chai", "tea", "pakoda", "soup"]
const DAILY_IMAGE_TERMS = ["grocery", "kirana", "daily", "fresh", "essentials", "atta", "rice", "dal", "vegetable", "vegetables", "milk", "bread"]

function optionLabel<T extends string>(options: Array<{ value: T; label: string }>, value: T) {
  return options.find((option) => option.value === value)?.label ?? value
}

function isLocalizedImageLanguage(language: string) {
  return language === "hi" || language === "mr"
}

function categoryFromText(signal: string): HeroCategory | null {
  if (hasTerm(signal, HOLI_TERMS)) return "holi"
  if (hasTerm(signal, BEAUTY_TERMS)) return "beauty"
  if (hasTerm(signal, SNACK_TERMS)) return "snacks"
  if (hasTerm(signal, OIL_GHEE_TERMS)) return "oil-ghee"
  if (hasTerm(signal, CLEANING_HOME_TERMS)) return "cleaning-home"
  if (hasTerm(signal, DAIRY_BREAKFAST_IMAGE_TERMS)) return "dairy-breakfast"
  if (hasTerm(signal, PANTRY_IMAGE_TERMS)) return "pantry-staples"
  if (hasTerm(signal, MONSOON_IMAGE_TERMS)) return "monsoon"
  if (hasTerm(signal, FESTIVE_TERMS)) return "festival"
  if (hasTerm(signal, DAILY_IMAGE_TERMS)) return "daily"
  return null
}

function categoryFromSignal(input: Pick<DirectionDefaultsInput, "promptHint" | "basketName" | "productNames">): HeroCategory {
  const promptCategory = categoryFromText((input.promptHint ?? "").toLowerCase())
  const productNames = input.productNames ?? []
  if (productNames.length) {
    const counts = new Map<HeroCategory, number>()
    for (const productName of productNames) {
      const category = categoryFromText(productName.toLowerCase())
      if (category) counts.set(category, (counts.get(category) ?? 0) + 1)
    }
    const ranked = Array.from(counts.entries()).sort((a, b) => b[1] - a[1])
    if (ranked.length) {
      const [topCategory, topCount] = ranked[0]
      const secondCount = ranked[1]?.[1] ?? 0
      if (secondCount > 0 && topCount - secondCount <= 1) return promptCategory ?? "mixed-supermarket"
      return topCategory
    }
  }

  const basketCategory = categoryFromText((input.basketName ?? "").toLowerCase())
  if (basketCategory) return basketCategory

  return promptCategory ?? "general"
}

function isHeroStyle(value: unknown): value is AILabHeroStyle {
  return AI_LAB_HERO_STYLE_OPTIONS.some((option) => option.value === value)
}

function isVibe(value: unknown): value is AILabVibe {
  return AI_LAB_VIBE_OPTIONS.some((option) => option.value === value)
}

function isTextStyle(value: unknown): value is AILabTextStyle {
  return AI_LAB_TEXT_STYLE_OPTIONS.some((option) => option.value === value)
}

export function defaultImageDirection(input: DirectionDefaultsInput): AILabImageDirection {
  const category = categoryFromSignal(input)
  const localized = isLocalizedImageLanguage(input.language)
  const promptCategory = categoryFromText((input.promptHint ?? "").toLowerCase())
  const festivalCue = category === "holi" || category === "festival" || promptCategory === "holi" || promptCategory === "festival"

  const base: AILabImageDirection = {
    heroStyle: category === "monsoon" ? "store-aisle" : "products-only",
    vibe: festivalCue ? "festival-colorful" : category === "beauty" ? "premium-clean" : category === "daily" || category === "monsoon" || category === "pantry-staples" || category === "dairy-breakfast" ? "fresh-daily-essentials" : "big-discount-energy",
    textStyle: localized ? "minimal-no-text" : "bold-3d-retail-title",
  }

  const requested = input.imageDirection
  if (!requested) return base

  return {
    heroStyle: isHeroStyle(requested.heroStyle) ? requested.heroStyle : base.heroStyle,
    vibe: isVibe(requested.vibe) ? requested.vibe : base.vibe,
    textStyle: localized ? "minimal-no-text" : isTextStyle(requested.textStyle) ? requested.textStyle : base.textStyle,
  }
}

export function normalizeImageDirection(
  value: unknown,
  defaults: Omit<DirectionDefaultsInput, "imageDirection">
): AILabImageDirection {
  const imageDirection = value && typeof value === "object" ? (value as Partial<AILabImageDirection>) : null
  return defaultImageDirection({ ...defaults, imageDirection })
}

function categoryPrompt(category: HeroCategory) {
  if (category === "beauty") {
    return "Primary basket theme: beauty/personal care. Premium supermarket beauty and hygiene promotional hero image, a premium Indian supermarket personal-care flyer hero image, beauty aisle or clean counter mood, elegant generic unbranded soap, shampoo, skincare, cream, lotion, and hygiene pack shapes, women-focused shopping mood, glossy high-conversion retail design, pink, gold, cream palette with rose accents, clean center-safe title area. Do not introduce unrelated categories such as biscuits, noodles, vegetables, cooking oil, or floor cleaner."
  }
  if (category === "holi") {
    return "Primary basket theme: festival grocery/Holi. Holi grocery promotional hero, festive supermarket stock-up mood for snacks, sweets, beverages, pantry, and household shopping only when aligned with the basket, gulal-inspired color energy, warm orange, pink, yellow, red, and festive gold palette, joyful but uncluttered retail composition."
  }
  if (category === "snacks") {
    return "Primary basket theme: snacks/biscuits. Premium snack-party supermarket hero, snack shelves, generic unbranded biscuit packs, namkeen, chips, cookies, wafers, and tea-time products clearly visible, weekend family treat mood, yellow, red, orange, chocolate brown palette, high-energy retail banner lighting. Do not introduce skincare, shampoo, detergent, vegetables, or cooking oil."
  }
  if (category === "oil-ghee") {
    return "Primary basket theme: oil/ghee. Premium oil and ghee supermarket promotional hero, generic unbranded cooking oil and ghee pack shapes, kitchen staples and value-sale energy, golden yellow, deep red, green, and cream palette, trustworthy grocery mood. Avoid beauty, snacks, cleaning, and fresh produce unless selected in the basket."
  }
  if (category === "pantry-staples") {
    return "Primary basket theme: pantry/staples. Premium kirana staples hero with generic unbranded atta, rice, dal, pulses, sugar, salt, spices, and stock-up shelf mood, warm cream, green, and value red accents. Avoid beauty, skincare, random snacks, detergents, and fresh produce unless selected in the basket."
  }
  if (category === "dairy-breakfast") {
    return "Primary basket theme: dairy/breakfast. Clean morning supermarket hero with generic unbranded milk, bread, butter, cereal, breakfast and dairy pack shapes, fresh daily essentials mood, cool cream, fresh green, yellow, and blue accents. Avoid unrelated cleaning, skincare, snacks, and oil products unless selected in the basket."
  }
  if (category === "cleaning-home") {
    return "Primary basket theme: cleaning/home care. Fresh home-care supermarket hero with generic unbranded detergent, dishwash, floor cleaner, laundry, and cleaning product silhouettes, bright clean shelf mood, blue, green, white, and citrus accents. Avoid food, beauty, and festival products unless selected in the basket."
  }
  if (category === "monsoon") {
    return "Primary basket theme: monsoon essentials. Monsoon grocery promotional hero, rainy-season supermarket comfort shopping, tea, snacks, pantry staples, and daily essentials only when aligned with the selected basket, rain mood without clutter, fresh blue-green palette with warm orange/yellow accents, clean aisle atmosphere."
  }
  if (category === "daily") {
    return "Primary basket theme: daily essentials. Fresh daily essentials supermarket hero, staples, dairy, vegetables, and household basics arranged for fast kirana shopping when selected in the basket, fresh green and warm value palette, clean trustworthy composition."
  }
  if (category === "festival") {
    return "Primary basket theme: festival grocery. Festival supermarket hero, festive grocery stock-up mood, snacks, sweets, gifts, and household essentials only when aligned with the basket, warm gold and red accents, celebratory high-conversion retail style."
  }
  if (category === "mixed-supermarket") {
    return "Primary basket theme: mixed supermarket. Allow multiple selected supermarket categories, but keep the composition organized in clear shelf groups, avoid random clutter, duplicate products, and unrelated categories outside the selected basket."
  }
  return "High-conversion supermarket flyer hero style for Indian kirana and grocery promotions, premium retail composition, clean product arrangement, strong center-safe title area, energetic shopping mood."
}

function productFocusLine(basket?: BasketWithItems | null) {
  const names = basket?.items.map((item) => item.product_name).filter(Boolean).slice(0, 8) ?? []
  if (!names.length) return "Selected basket products are the primary source of truth when available. Use only supermarket/kirana category visuals that match the selected basket category."
  return `Selected basket products are the primary source of truth: ${names.join(", ")}. Build the hero around these product names and their dominant category. Use generic unbranded FMCG-style packs, silhouettes, shelves, baskets, counters, or aisles. Do not invent readable product labels, fake FMCG logos, or unrelated product categories.`
}

const BRAND_SAFETY_BLOCK = `BRAND AND LOGO SAFETY:
- Use generic supermarket/kirana visual language only.
- Do not include D-Mart, Reliance, Big Bazaar, Vishal, More, Star Bazaar, Walmart, Amazon, Flipkart, Blinkit, Zepto, Swiggy, Zomato, or any third-party store branding.
- Do not include fake supermarket employee uniforms with logos.
- If humans are included, they must wear plain unbranded clothing/aprons with no logos, no name tags, no badges, no caps with marks, and no store identity.
- No fake brand logos on shirts, badges, caps, aprons, product packs, shelves, or signs.
- No copyrighted or trademarked store interiors with identifiable branding.`

const NEGATIVE_CONSTRAINT_BLOCK = `NEGATIVE CONSTRAINTS - Do not include:
- store logos
- supermarket chain names
- staff uniform logos
- fake D-Mart/Reliance/Big Bazaar/More/Star Bazaar branding
- phone numbers
- addresses
- prices
- QR codes
- footer
- product grid
- watermark
- side borders
- white margins
- blank bottom strip
- duplicated products
- random unrelated categories
- products outside the selected basket context
- misspelled labels
- fake brand logos
- cluttered full flyer layout
- unreadable small text
- bad Devanagari text`

function typographyInstruction(
  context: AILabContext,
  generatedCopy: Pick<AILabGenerationResult, "offer_headline">,
  direction: AILabImageDirection
) {
  const textStyleLabel = optionLabel(AI_LAB_TEXT_STYLE_OPTIONS, direction.textStyle)
  if (isLocalizedImageLanguage(context.language)) {
    return `Text handling: Text style: ${textStyleLabel}. Do not render Marathi, Hindi, or any Devanagari title text inside the image. Prefer text-free or minimal-text hero artwork with a clean decorative title-safe panel. The app will render localized Marathi/Hindi text later with real fonts. No bad Devanagari text, no random unreadable text.`
  }
  if (direction.textStyle === "bold-3d-retail-title") {
    return `Text handling: Text style: ${textStyleLabel}. Use strong glossy dimensional retail typography. Render at most this exact English headline: "${generatedCopy.offer_headline}". Keep it crisp readable English only, centered in the safe area, with no random unreadable text.`
  }
  if (direction.textStyle === "clean-modern-title") {
    return `Text handling: Text style: ${textStyleLabel}. Render at most this exact English headline: "${generatedCopy.offer_headline}" in clean modern readable retail typography. No random unreadable text.`
  }
  return `Text handling: Text style: ${textStyleLabel}. Prefer no readable image-model text; leave a clean safe area so the app can render text later. No random unreadable text.`
}

export function buildContextualImproveChips(input: {
  promptHint?: string
  basketName?: string | null
  productNames?: string[]
  heroStyle: AILabHeroStyle
  vibe: AILabVibe
  textStyle: AILabTextStyle
  language: string
  offerHeadline?: string
}) {
  const promptCategory = categoryFromText((input.promptHint ?? "").toLowerCase())
  const category = promptCategory === "holi" || promptCategory === "festival" || promptCategory === "monsoon"
    ? promptCategory
    : categoryFromSignal(input)
  const chips: string[] = []

  if (category === "beauty") {
    chips.push("Make it more premium beauty-focused", "Use softer pink and gold palette", "Show more skincare products", "Make title area cleaner")
    if (input.heroStyle === "people-products") chips.push("Remove people, focus on products")
  } else if (category === "holi") {
    chips.push("Use warmer Holi colors", "Add festive gulal energy", "Keep title more centered", "Reduce clutter", "Make grocery products more visible")
  } else if (category === "snacks") {
    chips.push("Make it more snack-party style", "Add biscuit packs clearly", "Use yellow and red retail energy", "Make text bolder", "Cleaner supermarket shelf background")
  } else if (category === "oil-ghee") {
    chips.push("Show oil and ghee packs clearly", "Use richer golden palette", "Make it feel like a big staple sale", "Keep title area cleaner")
  } else if (category === "monsoon") {
    chips.push("Make it more monsoon grocery-focused", "Add tea and snack comfort mood", "Use fresh rainy colors", "Reduce clutter")
  } else {
    chips.push("Make products more visible", "Make title area cleaner", "Use stronger supermarket colors", "Reduce clutter")
  }

  if (isLocalizedImageLanguage(input.language)) chips.push("Keep image mostly text-free")
  if (input.vibe === "premium-clean" && category !== "beauty") chips.push("Make it more premium and clean")
  if (input.textStyle === "minimal-no-text" && !isLocalizedImageLanguage(input.language)) chips.push("Leave more space for app text")

  return Array.from(new Set(chips)).slice(0, 8)
}

function textForBasket(basket: BasketWithItems) {
  return basket.items.map((item) => item.product_name.toLowerCase()).join(" ")
}

function isInWindow(date: Date, window: FestivalWindow) {
  return date.getMonth() + 1 === window.month && date.getDate() >= window.day_start && date.getDate() <= window.day_end
}

function dateBasedOccasion(countryCode: string, base = new Date()): AILabOccasion | null {
  const isIndia = countryCode.toUpperCase() === "IN"
  for (let offset = 0; offset <= 14; offset += 1) {
    const date = new Date(base)
    date.setDate(base.getDate() + offset)
    const match = INDIAN_FESTIVAL_CALENDAR.find((festival) => (!festival.indiaOnly || isIndia) && isInWindow(date, festival))
    if (match) return match.occasion
  }
  return null
}

function hasTerm(text: string, terms: string[]) {
  return terms.some((term) => text.includes(term))
}

function discountFor(item: BasketItem) {
  if (!item.mrp || !item.price || item.mrp <= item.price) return 0
  return ((item.mrp - item.price) / item.mrp) * 100
}

function avgDiscount(items: BasketItem[]) {
  const discounts = items.map(discountFor).filter((value) => value > 0)
  if (!discounts.length) return 0
  return discounts.reduce((sum, value) => sum + value, 0) / discounts.length
}

function stapleRatio(basket: BasketWithItems) {
  if (!basket.items.length) return 0
  const staples = basket.items.filter((item) => hasTerm(item.product_name.toLowerCase(), STAPLE_TERMS))
  return staples.length / basket.items.length
}

function productSignalOccasion(basket: BasketWithItems, existingFestival: AILabOccasion | null): AILabOccasion | null {
  const text = textForBasket(basket)
  if (hasTerm(text, SCHOOL_TERMS)) return "school-season"
  if (hasTerm(text, SUMMER_TERMS)) return "summer-cool"
  if (hasTerm(text, MONSOON_TERMS)) return "monsoon-fresh"
  if (avgDiscount(basket.items) >= 45) return "clearance"
  if (stapleRatio(basket) >= 0.8) return "daily-fresh"
  if (hasTerm(text, FESTIVE_TERMS) && existingFestival) return existingFestival
  return null
}

function fallbackOccasion(base = new Date()): AILabOccasion {
  const day = base.getDay()
  if (day === 5 || day === 6) return "weekend-sale"
  if (base.getDate() >= 25) return "month-end-savings"
  return "daily-fresh"
}

// Maps an optional free-text user hint (e.g. "Diwali offer", "weekend sale") to an occasion so the
// hint steers the whole theme (colors + mood + copy), not just the copy. Festival/specific terms are
// listed before generic ones so "weekend diwali" resolves to diwali.
const HINT_OCCASION_MAP: Array<{ terms: string[]; occasion: AILabOccasion }> = [
  { terms: ["diwali", "deepavali", "deepawali", "dipavali"], occasion: "diwali" },
  { terms: ["holi"], occasion: "holi" },
  { terms: ["eid", "ramadan", "ramzan", "bakri"], occasion: "eid" },
  { terms: ["christmas", "xmas", "x-mas"], occasion: "christmas" },
  { terms: ["new year", "new-year", "newyear", "naya saal"], occasion: "new-year" },
  { terms: ["pongal", "onam", "sankranti", "makar", "baisakhi", "lohri", "harvest"], occasion: "harvest-festival" },
  { terms: ["monsoon", "rain", "barish", "barsaat"], occasion: "monsoon-fresh" },
  { terms: ["summer", "garmi", "cold drink", "cool"], occasion: "summer-cool" },
  { terms: ["school", "back to school", "stationery", "exam"], occasion: "school-season" },
  { terms: ["clearance", "stock clear", "blowout"], occasion: "clearance" },
  { terms: ["month end", "month-end", "salary", "budget", "savings"], occasion: "month-end-savings" },
  { terms: ["weekend"], occasion: "weekend-sale" },
  { terms: ["daily", "staple", "fresh", "grocery", "kirana"], occasion: "daily-fresh" },
]

function hintOccasion(hint: string | undefined): AILabOccasion | null {
  if (!hint) return null
  const normalized = hint.toLowerCase()
  for (const entry of HINT_OCCASION_MAP) {
    if (entry.terms.some((term) => normalized.includes(term))) return entry.occasion
  }
  return null
}

function moodForOccasion(occasion: AILabOccasion): AILabMood {
  if (occasion === "diwali" || occasion === "harvest-festival" || occasion === "holi" || occasion === "eid" || occasion === "christmas") {
    return "festive-warm"
  }
  if (occasion === "new-year" || occasion === "weekend-sale" || occasion === "clearance") return "bold-bright"
  if (occasion === "month-end-savings" || occasion === "school-season") return "clean-minimal"
  if (occasion === "daily-fresh" || occasion === "monsoon-fresh") return "fresh-green"
  if (occasion === "summer-cool") return "vibrant-fun"
  return "bold-bright"
}

function styleForBasket(basket: BasketWithItems): AILabStyle {
  if (avgDiscount(basket.items) > 20) return "big-savings"
  const averagePrice = basket.items.length
    ? basket.items.reduce((sum, item) => sum + (item.price ?? 0), 0) / basket.items.length
    : 0
  if (averagePrice > 200) return "premium-quality"
  if (stapleRatio(basket) >= 0.8) return "family-value"
  return "big-savings"
}

function storeCountry(store: StoreProfile) {
  return (store.country_code || (store.currency === "INR" ? "IN" : "US")).toUpperCase()
}

function storeCurrencySymbol(store: StoreProfile) {
  return store.currency_symbol || (storeCountry(store) === "IN" ? "₹" : getCurrencySymbol(store.currency ?? "USD"))
}

export function detectContextSignals(
  inputs: AILabInputs,
  basket: BasketWithItems,
  store: StoreProfile,
  promptHint?: string
): AILabContext {
  const country_code = storeCountry(store)
  const festival = dateBasedOccasion(country_code)
  // A user hint wins over auto-detection so the typed theme drives colors + mood, not just copy.
  const occasion = hintOccasion(promptHint) ?? festival ?? productSignalOccasion(basket, festival) ?? fallbackOccasion()
  const mood = moodForOccasion(occasion)
  const style = styleForBasket(basket)

  return {
    ...inputs,
    occasion,
    mood,
    style,
    currency_symbol: storeCurrencySymbol(store),
    country_code,
  }
}

function languageInstruction(languageCode: string) {
  if (languageCode === "en") {
    return "Write ALL copy in English. Use punchy, direct retail language. Short words, strong verbs."
  }
  if (languageCode === "hi") {
    return "Write ALL copy in Hindi using Devanagari script. Use everyday conversational Hindi (Delhi/UP/MP style). NOT formal Sanskrit-heavy Hindi."
  }
  if (languageCode === "mr") {
    return "Write ALL copy in Marathi using Devanagari script. Use everyday conversational Marathi (Maharashtra style)."
  }

  const language = getSupportedLanguage(languageCode)
  const label = language?.label_en ?? languageCode
  return `Write ALL copy in ${label}. Use casual everyday language a shopkeeper would use, not formal or literary language.`
}

function productLines(context: AILabContext, basket: BasketWithItems) {
  return basket.items
    .map((item) => {
      const sale = item.price ?? "TBD"
      const mrp = item.mrp ?? "-"
      return `- ${item.product_name}: Sale ${context.currency_symbol}${sale} | MRP ${context.currency_symbol}${mrp} | ${item.unit ?? ""}`.trim()
    })
    .join("\n")
}

export function buildAILabPrompt(
  context: AILabContext,
  basket: BasketWithItems,
  store: StoreProfile
): string {
  const mood = MOOD_CONTEXT[context.mood]
  const occasion = OCCASION_CONTEXT[context.occasion]

  return `You are an expert Indian supermarket flyer designer with deep knowledge of:
- Indian grocery retail (kirana, supermarket, hypermarket)
- Indian consumer psychology and purchase triggers
- Regional language copywriting (Hindi, Marathi, English)
- FMCG product categories and seasonal demand
- Indian festival and occasion calendar
- High-performing generic Indian supermarket and kirana retail campaigns, without chain names or third-party branding

You produce flyer copy and color design that makes Indian shopkeepers look professional without them needing any design skills.

OCCASION CONTEXT:
${occasion}

MOOD CONTEXT:
Color guidance: ${mood.colors}
Copy tone: ${mood.tone}

INTERNAL STYLE:
${context.style}

BASKET PRODUCTS (use these exactly, do not add or remove products):
${productLines(context, basket)}

STORE PROFILE:
- Store name: ${store.name}
- Location: ${store.city ?? store.address ?? "India"}
- WhatsApp: ${store.whatsapp_number ?? store.phone ?? ""}
- Country code: ${context.country_code}

LANGUAGE:
${languageInstruction(context.language)}

Respond ONLY with a valid JSON object matching this exact schema. No markdown, no explanation:
{
  "offer_headline": "...",
  "offer_subheadline": "...",
  "offer_date_text": "...",
  "primary_color": "#RRGGBB",
  "accent_color": "#RRGGBB",
  "card_background_color": "#RRGGBB",
  "product_area_background": "#RRGGBB",
  "footer_background_color": "#RRGGBB",
  "footer_text_color": "#RRGGBB",
  "price_badge_color": "#RRGGBB",
  "offer_badge_color": "#RRGGBB",
  "palette": {
    "primary_color": "#RRGGBB",
    "accent_color": "#RRGGBB",
    "header_background_color": "#RRGGBB",
    "product_area_background_color": "#RRGGBB",
    "product_card_background_color": "#RRGGBB",
    "card_background_color": "#RRGGBB",
    "grid_bg": "#RRGGBB",
    "card_bg": "#RRGGBB",
    "grid_border_color": "#RRGGBB",
    "price_badge_color": "#RRGGBB",
    "discount_badge_bg": "#RRGGBB",
    "discount_badge_color": "#RRGGBB",
    "mrp_badge_color": "#RRGGBB",
    "date_badge_color": "#RRGGBB",
    "footer_bg": "#RRGGBB",
    "footer_background_color": "#RRGGBB",
    "footer_text_color": "#RRGGBB",
    "footer_accent_color": "#RRGGBB"
  },
  "recommended_layout": "one of: uniform-grid|hero-top-left|center-stage|twin-peaks|banner-breaker|mosaic|footer-feature|magazine-zigzag|checkerboard|railroad"
}

Rules:
- offer_headline: max 8 words, punchy, in the correct language
- offer_subheadline: max 15 words, supporting line, in the correct language
- offer_date_text: in English always (e.g. "Valid 14-16 Jun 2026")
- All colors must be valid 6-digit hex codes starting with #
- recommended_layout must match product count: uniform-grid for 15 uniform products, hero-top-left or center-stage for featured layouts, mosaic for variety
- card_background_color should contrast well with product images (avoid pure white if primary is light)
- footer_background_color should match or complement primary_color
- palette must be valid JSON colors for the app-rendered parts of the flyer
- palette must be coordinated but not identical: use related shades, tints, accents, and contrast colors instead of one flat color everywhere
- product_area_background_color/grid_bg and product_card_background_color/card_bg should be themed and readable, not plain white unless the design intentionally needs it
- price_badge_color, discount_badge_color, mrp_badge_color, and date_badge_color must be high-contrast retail badge colors that remain editable in the app
- The app renders the product grid and footer separately, so palette.grid_bg, palette.card_bg, palette.grid_border_color, palette.price_badge_color, palette.discount_badge_bg, palette.footer_bg, palette.footer_text_color, and palette.footer_accent_color must visually match the hero image theme`
}

function occasionLabel(occasion: AILabOccasion) {
  return occasion.split("-").map((part) => part[0]?.toUpperCase() + part.slice(1)).join(" ")
}

export function buildHeroImagePrompt(
  context: AILabContext,
  generatedCopy: Pick<AILabGenerationResult, "offer_headline" | "primary_color" | "accent_color">,
  promptHint?: string,
  basket?: BasketWithItems | null,
  imageDirection?: AILabImageDirection
): string {
  // Basket products are the source of truth; the user's hint steers mood/season
  // only when it does not conflict with the selected basket context.
  const subject = promptHint?.trim()
    ? `User mood/theme hint: ${promptHint.trim()}. Depict it only when it matches the selected basket products and category.`
    : `Theme: ${occasionLabel(context.occasion)} season at an Indian supermarket.`

  const productNames = basket?.items.map((item) => item.product_name) ?? []
  const subjectPriority = productNames.length
    ? `Priority order for hero content: 1. selected basket products (${productNames.slice(0, 12).join(", ")}), 2. selected basket category, 3. user prompt mood/season only if it does not conflict.`
    : "Priority order for hero content: 1. selected basket category, 2. user prompt mood/season, 3. generic supermarket context."
  const direction = defaultImageDirection({
    language: context.language,
    promptHint,
    basketName: basket?.name,
    productNames,
    imageDirection: imageDirection ?? context.image_direction,
  })
  const category = categoryFromSignal({ promptHint, basketName: basket?.name, productNames })
  const heroStyleLabel = optionLabel(AI_LAB_HERO_STYLE_OPTIONS, direction.heroStyle)
  const vibeLabel = optionLabel(AI_LAB_VIBE_OPTIONS, direction.vibe)
  const textStyleLabel = optionLabel(AI_LAB_TEXT_STYLE_OPTIONS, direction.textStyle)

  return `${AI_LAB_HERO_IMAGE_RULE}

Create a professional Indian supermarket/kirana/grocery promotional hero/header image, photorealistic or premium retail-art style.
${subject}
${subjectPriority}
Internal expert expansion from selected basket/category:
${categoryPrompt(category)}
${productFocusLine(basket)}

IMAGE DIRECTION OPTIONS:
- Hero style: ${heroStyleLabel}
- Vibe: ${vibeLabel}
- Text style: ${textStyleLabel}

Color scheme: primary ${generatedCopy.primary_color}, accent ${generatedCopy.accent_color}.
Style: high-conversion supermarket flyer hero style, modern Indian retail, vibrant, clean composition, supermarket energy, premium lighting, no generic stock-photo look.
${typographyInstruction(context, generatedCopy, direction)}
${BRAND_SAFETY_BLOCK}
Supermarket-only constraints: supermarket/kirana/grocery focused themes and supermarket/kirana categories only: grocery, snacks, staples, fresh, dairy, beverages, household cleaning, beauty/personal care, festival shopping, oil/ghee, and daily essentials. Do not show fashion, electronics, appliances, or non-grocery categories. Also avoid jewelry, cars, or non-supermarket categories.
Category presets: Holi grocery, Weekend deals, Dairy breakfast, Snacks, Pantry stock-up, Cleaning/home care, Beauty/personal care, Oil/ghee, Monsoon grocery, Festival grocery.
Do not generate the full flyer. Do not include product cards, product grids, footer bars, store details, phone/address, prices, QR codes, watermarks, side borders, white margins, blurred borders, or a blank bottom strip. Strictly no blank bottom strip.
multiple products from one or more grocery categories may be featured when appropriate for hypermarket or supermarket promotions.
Use safe generic Indian FMCG visual cues: generic pack shapes, category-appropriate colors, shelves, baskets, counters, and aisles with no readable brand names or fake logos.
High resolution, professional photography style, warm lighting for festive occasions.
Safe zone: keep the center 60% of the image uncluttered enough for title placement. Keep all important title/text inside the center-safe area with generous margins.
${NEGATIVE_CONSTRAINT_BLOCK}
No random unreadable text. No bad Devanagari text.`
}
