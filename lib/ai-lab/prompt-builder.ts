import { getCurrencySymbol } from "@/lib/currency"
import { getSupportedLanguage } from "@/lib/ai-lab/languages"
import {
  buildCategoryLockPrompt,
  deriveHeroCategory,
  GLOBAL_HERO_NEGATIVE,
  isHeroLockCategory,
  type HeroLockCategory,
} from "@/lib/ai-lab/hero-category-rules"
import { buildLanguagePrompt, toFlyerLanguage } from "@/lib/ai-lab/hero-language-rules"
import type {
  AILabContext,
  AILabGenerationResult,
  AILabHeroStyle,
  AILabImageDirection,
  AILabInputs,
  AILabMood,
  AILabOccasion,
  AILabRegenerateReason,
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

export type AILabDominantCategory =
  | "beauty_personal_care"
  | "soap_shampoo_hygiene"
  | "snacks_biscuits"
  | "tea_coffee_breakfast"
  | "pantry_staples"
  | "atta_rice_dal"
  | "oil_ghee"
  | "dairy_breakfast"
  | "cleaning_home_care"
  | "fresh_produce"
  | "beverages"
  | "festival_grocery"
  | "monsoon_essentials"
  | "mixed_hypermarket"

export type AILabHouseStylePreset =
  | "flash_sale_grocery_energy"
  | "beauty_hygiene_premium_flash"
  | "super_savings_motion_hero"

export interface AILabBasketCategoryRecipe {
  dominantCategory: AILabDominantCategory
  supportingCategories: AILabDominantCategory[]
  mustIncludeVisualCues: string[]
  mustAvoidCategories: AILabDominantCategory[]
  market: "India"
  heroStylePreset: AILabHouseStylePreset
}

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

const BASKET_CATEGORY_TERMS: Record<Exclude<AILabDominantCategory, "mixed_hypermarket">, string[]> = {
  beauty_personal_care: [
    "beauty",
    "personal care",
    "skin care",
    "skincare",
    "cream",
    "lotion",
    "moisturizer",
    "moisturiser",
    "vaseline",
    "nivea",
    "face wash",
    "cosmetic",
    "makeup",
    "body care",
    "deodorant",
  ],
  soap_shampoo_hygiene: [
    "soap",
    "shampoo",
    "conditioner",
    "body wash",
    "handwash",
    "sanitizer",
    "sanitiser",
    "toothpaste",
    "tooth brush",
    "toothbrush",
    "hygiene",
  ],
  snacks_biscuits: [
    "biscuit",
    "biscuits",
    "cookie",
    "cookies",
    "snack",
    "snacks",
    "chips",
    "namkeen",
    "wafer",
    "wafers",
    "bhujia",
    "chivda",
    "kurkure",
    "chocolate",
  ],
  tea_coffee_breakfast: ["tea", "coffee", "chai", "cereal", "corn flakes", "oats", "muesli", "breakfast", "jam", "bread"],
  pantry_staples: ["sugar", "salt", "masala", "spice", "spices", "flour", "besan", "poha", "suji", "rava", "pasta", "noodle", "noodles"],
  atta_rice_dal: ["atta", "wheat", "rice", "basmati", "dal", "dall", "pulse", "pulses", "toor", "moong", "chana", "urad", "rajma"],
  oil_ghee: ["oil", "ghee", "refined oil", "mustard oil", "sunflower oil", "groundnut oil", "cooking oil"],
  dairy_breakfast: ["milk", "curd", "dahi", "butter", "cheese", "paneer", "lassi", "yogurt", "yoghurt"],
  cleaning_home_care: ["detergent", "cleaner", "floor cleaner", "dishwash", "dish wash", "soap powder", "phenyl", "toilet cleaner", "laundry", "home care"],
  fresh_produce: ["fruit", "fruits", "vegetable", "vegetables", "tomato", "onion", "potato", "banana", "apple", "mango", "fresh produce"],
  beverages: ["cola", "cold drink", "soft drink", "juice", "soda", "water bottle", "energy drink", "beverage", "beverages", "thums up", "sprite"],
  festival_grocery: ["sweet", "sweets", "mithai", "dry fruit", "dry fruits", "dates", "gift pack", "gift", "diwali", "holi", "eid"],
  monsoon_essentials: ["monsoon", "rain", "rainy", "umbrella", "chai", "pakoda", "soup", "kadha"],
}

const CATEGORY_VISUAL_CUES: Record<AILabDominantCategory, string[]> = {
  beauty_personal_care: [
    "generic unbranded Indian FMCG-style bottles, soaps, cream tubs, shampoo silhouettes",
    "glossy beauty aisle or clean personal-care counter",
    "soft product grouping with skincare, moisturizers, hygiene packs, and shampoo shapes",
  ],
  soap_shampoo_hygiene: [
    "generic unbranded soap bars, shampoo bottles, conditioner bottles, handwash and hygiene pack silhouettes",
    "clean personal-care shelf/counter mood",
    "fresh hygiene cues without detergents or grocery products",
  ],
  snacks_biscuits: [
    "generic unbranded biscuit packs, cookie packs, namkeen, chips and wafer silhouettes",
    "organized snack shelf or tea-time counter grouping",
    "high-energy snack promotion cues",
  ],
  tea_coffee_breakfast: [
    "generic unbranded tea, coffee, cereal, oats, bread and breakfast pack silhouettes",
    "morning retail counter mood",
    "warm breakfast shelf grouping",
  ],
  pantry_staples: [
    "generic unbranded staples packs, masala pouches, sugar, salt, flour and pantry shelf cues",
    "organized kirana stock-up mood",
    "trustworthy staple sale composition",
  ],
  atta_rice_dal: [
    "generic unbranded atta bags, rice bags, dal and pulse pack silhouettes",
    "Indian kitchen staples shelf grouping",
    "warm stock-up value sale energy",
  ],
  oil_ghee: [
    "generic unbranded cooking oil bottles, oil pouches and ghee jar/tin silhouettes",
    "golden staple sale mood",
    "clean kitchen essentials grouping",
  ],
  dairy_breakfast: [
    "generic unbranded milk cartons, curd tubs, butter packs, cheese and paneer silhouettes",
    "fresh morning dairy counter mood",
    "cool clean breakfast retail grouping",
  ],
  cleaning_home_care: [
    "generic unbranded detergent packs, dishwash bottles, floor cleaner, laundry and home-care silhouettes",
    "bright clean home-care shelf mood",
    "blue/green hygiene and sparkle cues without food products",
  ],
  fresh_produce: [
    "fresh Indian produce cues such as vegetables and fruits in baskets/crates",
    "clean produce-market freshness",
    "green daily-fresh retail mood",
  ],
  beverages: [
    "generic unbranded beverage bottles, juice cartons, water bottles and soft drink silhouettes",
    "chilled retail shelf or crate grouping",
    "refreshing drink promotion mood",
  ],
  festival_grocery: [
    "generic unbranded sweets, dry fruits, festive grocery packs and gifting silhouettes",
    "Indian festive retail accents",
    "warm celebratory supermarket stock-up mood",
  ],
  monsoon_essentials: [
    "generic unbranded tea, soup, snack, comfort grocery and rainy-season shelf cues",
    "monsoon retail mood without random unrelated products",
    "blue-green rainy accents with warm snack/tea highlights",
  ],
  mixed_hypermarket: [
    "organized supermarket category groups using only selected basket categories",
    "generic unbranded Indian FMCG-style grocery, snacks, staples, dairy, beverages, cleaning or personal-care pack silhouettes as selected",
    "clean hypermarket shelf/cart/basket composition without random clutter",
  ],
}

const CATEGORY_AVOID: Record<AILabDominantCategory, AILabDominantCategory[]> = {
  beauty_personal_care: ["snacks_biscuits", "fresh_produce", "oil_ghee", "atta_rice_dal", "cleaning_home_care", "beverages"],
  soap_shampoo_hygiene: ["snacks_biscuits", "fresh_produce", "oil_ghee", "atta_rice_dal", "cleaning_home_care", "beverages"],
  snacks_biscuits: ["beauty_personal_care", "soap_shampoo_hygiene", "cleaning_home_care", "fresh_produce", "oil_ghee"],
  tea_coffee_breakfast: ["beauty_personal_care", "cleaning_home_care", "fresh_produce", "oil_ghee"],
  pantry_staples: ["beauty_personal_care", "soap_shampoo_hygiene", "cleaning_home_care", "fresh_produce"],
  atta_rice_dal: ["beauty_personal_care", "soap_shampoo_hygiene", "cleaning_home_care", "fresh_produce"],
  oil_ghee: ["beauty_personal_care", "soap_shampoo_hygiene", "snacks_biscuits", "cleaning_home_care", "fresh_produce"],
  dairy_breakfast: ["beauty_personal_care", "soap_shampoo_hygiene", "cleaning_home_care", "oil_ghee"],
  cleaning_home_care: ["beauty_personal_care", "soap_shampoo_hygiene", "snacks_biscuits", "fresh_produce", "oil_ghee", "dairy_breakfast"],
  fresh_produce: ["beauty_personal_care", "soap_shampoo_hygiene", "cleaning_home_care", "snacks_biscuits", "oil_ghee"],
  beverages: ["beauty_personal_care", "soap_shampoo_hygiene", "cleaning_home_care", "oil_ghee"],
  festival_grocery: ["beauty_personal_care", "soap_shampoo_hygiene", "cleaning_home_care", "fresh_produce"],
  monsoon_essentials: ["beauty_personal_care", "soap_shampoo_hygiene", "cleaning_home_care", "fresh_produce", "oil_ghee"],
  mixed_hypermarket: [],
}

function optionLabel<T extends string>(options: Array<{ value: T; label: string }>, value: T) {
  return options.find((option) => option.value === value)?.label ?? value
}

function isLocalizedImageLanguage(language: string) {
  return language === "hi" || language === "mr"
}

const CATEGORY_TIE_PRIORITY: AILabDominantCategory[] = [
  "beauty_personal_care",
  "soap_shampoo_hygiene",
  "snacks_biscuits",
  "atta_rice_dal",
  "pantry_staples",
  "oil_ghee",
  "tea_coffee_breakfast",
  "dairy_breakfast",
  "cleaning_home_care",
  "fresh_produce",
  "beverages",
  "festival_grocery",
  "monsoon_essentials",
]

const REGENERATE_REASONS: AILabRegenerateReason[] = [
  "no_brand_logos",
  "products_only",
  "less_clutter",
  "basket_strict",
  "indian_market_style",
  "reference_style",
  "title_safe",
]

function itemSignal(item: BasketItem) {
  const extra = item as BasketItem & { category?: unknown; product_category?: unknown; segment?: unknown }
  return [
    item.product_name,
    typeof extra.category === "string" ? extra.category : "",
    typeof extra.product_category === "string" ? extra.product_category : "",
    typeof extra.segment === "string" ? extra.segment : "",
  ]
    .join(" ")
    .toLowerCase()
}

function categoriesForText(signal: string): AILabDominantCategory[] {
  const categories: AILabDominantCategory[] = []
  for (const [category, terms] of Object.entries(BASKET_CATEGORY_TERMS) as Array<[Exclude<AILabDominantCategory, "mixed_hypermarket">, string[]]>) {
    if (hasTerm(signal, terms)) categories.push(category)
  }
  return categories
}

function categoryGroup(category: AILabDominantCategory) {
  if (category === "beauty_personal_care" || category === "soap_shampoo_hygiene") return "personal-care"
  if (category === "atta_rice_dal" || category === "pantry_staples") return "pantry"
  if (category === "tea_coffee_breakfast" || category === "dairy_breakfast") return "breakfast"
  return category
}

function rankedCategories(scores: Map<AILabDominantCategory, number>) {
  return Array.from(scores.entries()).sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1]
    return CATEGORY_TIE_PRIORITY.indexOf(a[0]) - CATEGORY_TIE_PRIORITY.indexOf(b[0])
  })
}

function dominantFromScores(scores: Map<AILabDominantCategory, number>, basketSignal: string): AILabDominantCategory {
  const ranked = rankedCategories(scores)
  if (!ranked.length) return "mixed_hypermarket"

  const personalCareScore = scores.get("beauty_personal_care") ?? 0
  const soapScore = scores.get("soap_shampoo_hygiene") ?? 0
  if (personalCareScore > 0 && soapScore > 0) {
    if (hasTerm(basketSignal, ["beauty", "personal care", "skin care", "skincare", "cream", "lotion", "moisturizer", "moisturiser"])) {
      return "beauty_personal_care"
    }
    if (soapScore > personalCareScore) return "soap_shampoo_hygiene"
    return "beauty_personal_care"
  }

  const attaScore = scores.get("atta_rice_dal") ?? 0
  const pantryScore = scores.get("pantry_staples") ?? 0
  if (attaScore > 0 && pantryScore > 0 && attaScore >= pantryScore) return "atta_rice_dal"

  return ranked[0][0]
}

function isBroadMixedBasket(scores: Map<AILabDominantCategory, number>, dominant: AILabDominantCategory, itemCount: number) {
  const groups = new Set(Array.from(scores.keys()).map(categoryGroup))
  if (groups.size < 3) return false
  const dominantScore = scores.get(dominant) ?? 0
  return itemCount === 0 || dominantScore / itemCount < 0.65
}

function houseStylePresetFor(input: {
  dominantCategory: AILabDominantCategory
  supportingCategories: AILabDominantCategory[]
  promptHint?: string
}): AILabHouseStylePreset {
  const signal = (input.promptHint ?? "").toLowerCase()
  const motionRequested = hasTerm(signal, ["cart", "trolley", "ride", "motion", "super savings", "speed", "moving"])
  if (input.dominantCategory === "mixed_hypermarket" && motionRequested) return "super_savings_motion_hero"
  if (input.dominantCategory === "beauty_personal_care" || input.dominantCategory === "soap_shampoo_hygiene") return "beauty_hygiene_premium_flash"
  return "flash_sale_grocery_energy"
}

export function normalizeRegenerateReason(value: unknown): AILabRegenerateReason | undefined {
  return REGENERATE_REASONS.includes(value as AILabRegenerateReason) ? (value as AILabRegenerateReason) : undefined
}

export function detectBasketCategoryRecipe(input: {
  basket?: BasketWithItems | null
  promptHint?: string
  market?: string
}): AILabBasketCategoryRecipe {
  const scores = new Map<AILabDominantCategory, number>()
  const basketSignals = [input.basket?.name ?? ""]

  for (const item of input.basket?.items ?? []) {
    const signal = itemSignal(item)
    basketSignals.push(signal)
    const categories = categoriesForText(signal)
    for (const category of categories) {
      scores.set(category, (scores.get(category) ?? 0) + 1)
    }
  }

  if (!scores.size && input.basket?.name) {
    for (const category of categoriesForText(input.basket.name.toLowerCase())) {
      scores.set(category, 1)
    }
  }

  const basketSignal = basketSignals.join(" ").toLowerCase()
  const dominantBeforeMixed = dominantFromScores(scores, basketSignal)
  const dominantCategory = isBroadMixedBasket(scores, dominantBeforeMixed, input.basket?.items.length ?? 0)
    ? "mixed_hypermarket"
    : dominantBeforeMixed
  const supportingCategories = rankedCategories(scores)
    .map(([category]) => category)
    .filter((category) => category !== dominantCategory)
    .slice(0, 6)
  const heroStylePreset = houseStylePresetFor({
    dominantCategory,
    supportingCategories,
    promptHint: input.promptHint,
  })

  return {
    dominantCategory,
    supportingCategories,
    mustIncludeVisualCues: CATEGORY_VISUAL_CUES[dominantCategory],
    mustAvoidCategories: CATEGORY_AVOID[dominantCategory],
    market: "India",
    heroStylePreset,
  }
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
    category_lock: isHeroLockCategory(requested.category_lock) ? requested.category_lock : base.category_lock ?? null,
  }
}

// Map the existing basket-derived dominant category onto the canonical
// supermarket category-lock used by the deterministic hero prompt builder.
export function mapDominantToLock(dominant: AILabDominantCategory): HeroLockCategory {
  switch (dominant) {
    case "beauty_personal_care":
    case "soap_shampoo_hygiene":
      return "PERSONAL_CARE"
    case "snacks_biscuits":
      return "SNACKS"
    case "beverages":
    case "tea_coffee_breakfast":
      return "BEVERAGES"
    case "pantry_staples":
    case "atta_rice_dal":
    case "oil_ghee":
      return "DAILY_STAPLES"
    case "dairy_breakfast":
      return "DAIRY_BREAKFAST"
    case "cleaning_home_care":
      return "HOUSEHOLD_CLEANING"
    case "fresh_produce":
      return "FRESH_PRODUCE"
    default:
      // festival_grocery, monsoon_essentials, mixed_hypermarket
      return "MIXED_SUPERMARKET"
  }
}

/**
 * Auto-detect the canonical supermarket category-lock for a basket using only
 * the basket name + product names (no AI, no live network). Used to default the
 * AI Lab category chip so a personal-care basket selects PERSONAL_CARE instead of
 * the previous fallback that drifted to DAILY_STAPLES. The user can still override
 * the chip; raw user prompt text never reaches this derivation, so an occasion
 * such as "Valentine's Day" cannot flip a personal-care basket to a grocery hero.
 */
export function deriveBasketLockCategory(
  basket: { name?: string | null; items?: Array<{ product_name: string }> } | null | undefined
): HeroLockCategory {
  if (!basket) return "MIXED_SUPERMARKET"
  const recipe = detectBasketCategoryRecipe({
    basket: {
      id: "",
      store_id: "",
      name: basket.name ?? "",
      created_at: "",
      preview_image_url: null,
      items: (basket.items ?? []).map((item, index) => ({
        id: `derive-${index}`,
        basket_id: "",
        position: index,
        product_name: item.product_name,
        price: null,
        mrp: null,
        unit: null,
        image_url: null,
        image_bank_id: null,
      })),
    },
  })
  return mapDominantToLock(recipe.dominantCategory)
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

function legacyCategoryForRecipe(recipe: AILabBasketCategoryRecipe, fallback: HeroCategory): HeroCategory {
  if (recipe.dominantCategory === "beauty_personal_care" || recipe.dominantCategory === "soap_shampoo_hygiene") return "beauty"
  if (recipe.dominantCategory === "snacks_biscuits") return "snacks"
  if (recipe.dominantCategory === "oil_ghee") return "oil-ghee"
  if (recipe.dominantCategory === "pantry_staples" || recipe.dominantCategory === "atta_rice_dal") return "pantry-staples"
  if (recipe.dominantCategory === "dairy_breakfast" || recipe.dominantCategory === "tea_coffee_breakfast") return "dairy-breakfast"
  if (recipe.dominantCategory === "cleaning_home_care") return "cleaning-home"
  if (recipe.dominantCategory === "fresh_produce") return "daily"
  if (recipe.dominantCategory === "festival_grocery") return "festival"
  if (recipe.dominantCategory === "monsoon_essentials") return "monsoon"
  if (recipe.dominantCategory === "mixed_hypermarket") return fallback === "holi" ? "holi" : "mixed-supermarket"
  return fallback
}

function marketInstruction(recipe: AILabBasketCategoryRecipe) {
  return `MARKET INSTRUCTION:
Market: ${recipe.market}.
Use Indian supermarket/kirana/hypermarket promotional visual language: Indian retail offer energy, category-appropriate Indian FMCG-style generic packaging, warm festive colors when relevant, grocery baskets, shelves, counters, and Indian household shopping mood.
Do not make it look like a global/foreign supermarket, Walmart, Costco, or western warehouse club.
No fake D-Mart, Reliance, Big Bazaar, More, Star Bazaar, Blinkit, Zepto, Swiggy Instamart, or third-party supermarket chain branding. No staff with branded uniforms.`
}

function houseStylePresetInstruction(recipe: AILabBasketCategoryRecipe) {
  if (recipe.heroStylePreset === "beauty_hygiene_premium_flash") {
    return `HOUSE STYLE PRESET:
Use the Alphenta Beauty & Hygiene Premium Flash house style as a strong default, inspired by the user's personal-care reference hero quality without copying it exactly.
Style cues: pink/rose/gold premium retail palette, glossy beauty aisle/counter mood, clean grouped personal-care pack silhouettes, elegant but high-conversion typography, premium Indian supermarket beauty campaign energy.
Keep the basket category dominant; no random grocery/snacks/detergents unless selected in the basket.`
  }
  if (recipe.heroStylePreset === "super_savings_motion_hero") {
    return `HOUSE STYLE PRESET:
Use the Alphenta Super Savings Ride / Motion Hero house style as a strong default, inspired by the user's motion reference hero quality without copying it exactly.
Use dynamic motion, supermarket basket/cart/trolley energy, big bold headline, evening/neon/high-energy supermarket mood.
Use this only for broad mixed supermarket/hypermarket baskets; avoid bicycle or vehicle concepts unless explicitly requested.`
  }
  return `HOUSE STYLE PRESET:
Use the Alphenta Flash Sale Grocery Energy house style as a strong default, inspired by the user's grocery reference hero quality without copying it exactly.
Style cues: dramatic high-energy background, bold premium retail composition, strong 3D/extruded typography when English text is allowed, yellow/red/orange contrast, clean product grouping, premium hypermarket promotion look.
Keep products organized and category-correct; no foreign brands, fake logos, or random products outside the basket.`
}

function basketCategoryInstruction(recipe: AILabBasketCategoryRecipe, basket: BasketWithItems | null | undefined, fallbackCategory: HeroCategory) {
  const legacyCategory = legacyCategoryForRecipe(recipe, fallbackCategory)
  const names = basket?.items.map((item) => item.product_name).filter(Boolean).slice(0, 12) ?? []
  const selectedProducts = names.length ? names.join(", ") : "selected basket products"
  const supporting = recipe.supportingCategories.length ? recipe.supportingCategories.join(", ") : "none"
  const avoid = recipe.mustAvoidCategories.length ? recipe.mustAvoidCategories.join(", ") : "none beyond the selected basket"

  return `BASKET CATEGORY INSTRUCTION:
Prompt priority: 1. selected basket products, 2. dominant product category/segment, 3. market (India), 4. hero style/vibe/text-style choices, 5. user prompt, 6. seasonal/festival context.
Dominant basket category: ${recipe.dominantCategory}.
Supporting basket categories: ${supporting}.
Selected basket product names for category locking, not logo rendering: ${selectedProducts}.
Required visual cues: ${recipe.mustIncludeVisualCues.join("; ")}.
Must avoid unrelated categories: ${avoid}.
Internal expert expansion from selected basket/category:
${categoryPrompt(legacyCategory)}`
}

function productFocusLine(basket?: BasketWithItems | null) {
  const names = basket?.items.map((item) => item.product_name).filter(Boolean).slice(0, 8) ?? []
  if (!names.length) return "Selected basket products are the primary source of truth when available. Use only supermarket/kirana category visuals that match the selected basket category."
  return `Selected basket products are the primary source of truth: ${names.join(", ")}. Use these names to infer category and pack shapes. Do not render exact real branded product packaging or logos. Show generic unbranded Indian FMCG-style packs, silhouettes, shelves, baskets, counters, or aisles that match their dominant category. Actual real products will be app-rendered later in the product grid. Do not invent readable product labels, fake FMCG logos, or unrelated product categories.`
}

function userThemeInstruction(promptHint?: string) {
  const hint = promptHint?.trim()
  if (!hint) return "USER THEME INSTRUCTION: No extra user theme was provided. Use the basket category and selected house-style preset as the creative source."
  const seasonalCategory = categoryFromText(hint.toLowerCase())
  const seasonalLine = seasonalCategory === "holi"
    ? "\nSeasonal treatment allowed: Holi grocery promotional hero mood and gulal-inspired color energy, applied only as festive accents around the selected basket category."
    : ""
  return `USER THEME INSTRUCTION:
User requested visual treatment: ${hint}.
Use the user request as mood, season, palette, lighting, and creative direction only. It must not replace or override the selected basket category. If the request is vague or seasonal, adapt it around the selected basket products.${seasonalLine}`
}

function compositionInstruction(recipe: AILabBasketCategoryRecipe) {
  const mixedLine = recipe.dominantCategory === "mixed_hypermarket"
    ? "For a mixed basket, organize categories in clear shelf/cart/counter groups and avoid random clutter."
    : "For a single-category basket, keep all visible product cues inside that category and its supporting categories."
  return `COMPOSITION INSTRUCTION:
Create one reusable SaaS hero/header image, not a complete poster or full flyer.
Full-bleed 16:9 landscape hero only. App-rendered product grid/footer/prices/address/phone will be added later.
${mixedLine}
Keep a clean center-safe title area. Avoid tiny badges, random discount stickers, fake prices, footer bars, product grids, address/phone, QR codes, and extra slogans.`
}

function paletteInstruction(generatedCopy: Pick<AILabGenerationResult, "primary_color" | "accent_color">) {
  return `PALETTE INSTRUCTION:
Color scheme: primary ${generatedCopy.primary_color}, accent ${generatedCopy.accent_color}.
Use a broad creative range when requested: festive, premium, cinematic, modern retail, minimal, elegant, neon, seasonal, hypermarket, flash sale, family shopping, or high-energy promotion.
The visual treatment can change, but the selected basket category must stay dominant.`
}

function cleanupConstraintInstruction(reason?: AILabRegenerateReason) {
  if (!reason) return ""
  const instructions: Record<AILabRegenerateReason, string> = {
    basket_strict: "Only show visual cues from selected basket category and supporting categories. Do not introduce unrelated products.",
    no_brand_logos: "No brand logos. Use no fake logos, no readable fake pack labels, no chain branding, no staff uniform marks, and no invented product labels.",
    products_only: "Products only. Focus on category-appropriate generic product packs/silhouettes. No people, no staff, no uniforms, no faces.",
    less_clutter: "Less clutter. Use fewer duplicated packs, cleaner grouping, stronger empty/safe center area, and a more reusable SaaS hero composition.",
    indian_market_style: "Use Indian supermarket/kirana/hypermarket promotional visual style, not global/foreign supermarket style.",
    reference_style: "Follow the Alphenta house style preset selected for this basket category.",
    title_safe: "Make title safer. Keep headline/title area centered, readable, uncrowded, and inside the center-safe area. No tiny subtitles or random extra slogans.",
  }
  return `REGENERATION CLEANUP CONSTRAINT:
${instructions[reason]}`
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
  imageDirection?: AILabImageDirection,
  regenerateReason?: AILabRegenerateReason
): string {
  // Basket products are the source of truth; the user's hint steers mood/season
  // only when it does not conflict with the selected basket context.
  const subject = promptHint?.trim()
    ? `User mood/theme hint: ${promptHint.trim()}. Depict it only when it matches the selected basket products and category.`
    : `Theme: ${occasionLabel(context.occasion)} season at an Indian supermarket.`

  const productNames = basket?.items.map((item) => item.product_name) ?? []
  const recipe = detectBasketCategoryRecipe({ basket, promptHint })
  const subjectPriority = productNames.length
    ? `Priority order for hero content: 1. selected basket products (${productNames.slice(0, 12).join(", ")}), 2. selected basket category, 3. India market style, 4. hero style choices, 5. user prompt mood/season only if it does not conflict.`
    : "Priority order for hero content: 1. selected basket category, 2. India market style, 3. user prompt mood/season, 4. generic supermarket context."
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

  // Deterministic category + language lock. Basket (and its derived dominant
  // category) and the explicit chip always beat the user's free-text hint.
  const lockedCategory = deriveHeroCategory({
    basketCategory: basket?.items?.length ? mapDominantToLock(recipe.dominantCategory) : null,
    categoryChip: isHeroLockCategory(direction.category_lock) ? direction.category_lock : null,
    productNames,
    description: promptHint,
  })
  const categoryLock = buildCategoryLockPrompt(lockedCategory)
  const languageLock = buildLanguagePrompt(toFlyerLanguage(context.language))

  return `${AI_LAB_HERO_IMAGE_RULE}

Create a professional Flyer Studio hero/header image for an Indian retail SaaS workflow, photorealistic or premium retail-art style.
${subject}
${subjectPriority}

CATEGORY LOCK (highest priority — overrides the user description and any seasonal hint):
${categoryLock.positive}
${categoryLock.negative}

LANGUAGE LOCK:
${languageLock.positive}
Language negatives: ${languageLock.negative}

${marketInstruction(recipe)}
${basketCategoryInstruction(recipe, basket, category)}
${houseStylePresetInstruction(recipe)}
${userThemeInstruction(promptHint)}
${productFocusLine(basket)}

IMAGE DIRECTION OPTIONS:
- Hero style: ${heroStyleLabel}
- Vibe: ${vibeLabel}
- Text style: ${textStyleLabel}

${paletteInstruction(generatedCopy)}
Style: high-conversion supermarket flyer hero style, modern Indian retail, vibrant, clean composition, supermarket energy, premium lighting, no generic stock-photo look.
${typographyInstruction(context, generatedCopy, direction)}
${compositionInstruction(recipe)}
${cleanupConstraintInstruction(regenerateReason)}
${BRAND_SAFETY_BLOCK}
Supermarket scope: show only Indian supermarket/kirana/grocery products that match the CATEGORY LOCK above. Do not show fashion, clothing, electronics, appliances, jewellery, salon, beauty mall, luxury mall, cars, or any non-grocery retail.
Do not generate the full flyer. Do not include product cards, product grids, footer bars, store details, phone/address, prices, QR codes, watermarks, side borders, white margins, blurred borders, or a blank bottom strip. Strictly no blank bottom strip.
multiple products from one or more grocery categories may be featured when appropriate for hypermarket or supermarket promotions.
Use safe generic Indian FMCG visual cues: generic pack shapes, category-appropriate colors, shelves, baskets, counters, and aisles with no readable brand names or fake logos.
High resolution, professional photography style, warm lighting for festive occasions.
Safe zone: keep the center 60% of the image uncluttered enough for title placement. Keep all important title/text inside the center-safe area with generous margins.
${NEGATIVE_CONSTRAINT_BLOCK}
${GLOBAL_HERO_NEGATIVE}
${categoryLock.negative}
Language negatives: ${languageLock.negative}
No random unreadable text. No bad Devanagari text.`
}
