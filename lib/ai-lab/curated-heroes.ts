// Curated hero-first matching for AI Lab.
//
// Production-safe flow: instead of leading with live AI image generation (which
// is inconsistent and can make a flyer look worse), the default path picks a
// curated, category-matched hero background. The app still generates the
// title/subtitle/palette; the curated hero is only the background image. Live AI
// hero generation stays a beta/custom opt-in.
//
// The curated library below is self-contained so every supermarket category has
// guaranteed coverage (admin-approved / intern-style heroes). Hero image URLs use
// the same deterministic `heroImage()` source the browse templates use — no live
// AI call is made to build these options.

import { heroImage } from "@/lib/sample-templates"
import { normalizeTemplatePalette } from "@/lib/template-palette"
import type { HeroLockCategory } from "@/lib/ai-lab/hero-category-rules"
import type { Lang, TemplateStyle } from "@/lib/types"

export type CuratedHeroOccasion =
  | "valentine"
  | "festival"
  | "monsoon"
  | "summer"
  | "match"
  | "weekend"
  | "school"

export interface CuratedHero {
  id: string
  category: HeroLockCategory
  name: string
  name_mr: string
  description: string
  hero_image_url: string
  preview_image_url: string
  palette: TemplateStyle
  /** Occasions this hero leans into. Empty = evergreen for the category. */
  occasions: CuratedHeroOccasion[]
  supportedLanguages: Lang[]
  /** True when surfaced as a safe fallback (the basket category had < 3 exact heroes). */
  isFallback?: boolean
  /** True for the single recommended (auto-selected) hero. */
  recommended?: boolean
  /** Internal ranking score (debug/tests). */
  score?: number
}

// Occasion detection is deterministic text matching on the user prompt only. The
// basket decides the category; the prompt only steers occasion/theme/mood.
const OCCASION_TERMS: Record<CuratedHeroOccasion, string[]> = {
  valentine: ["valentine", "valentines", "valentine's", "couple", "couples", "love", "romantic", "romance", "rose day"],
  festival: ["festival", "festive", "diwali", "deepavali", "deepawali", "eid", "holi", "rakhi", "raksha bandhan", "navratri", "pongal", "onam", "christmas", "new year", "celebration", "ganesh", "dussehra", "ugadi"],
  monsoon: ["monsoon", "rain", "rainy", "barish", "shower"],
  summer: ["summer", "cool", "cooler", "chill", "chilled", "hot day", "garmi"],
  match: ["match", "cricket", "ipl", "world cup", "game night", "big match", "sports"],
  weekend: ["weekend", "saturday", "sunday"],
  school: ["school", "back to school", "tiffin", "kids", "students"],
}

export function detectOccasions(promptHint: string | null | undefined): CuratedHeroOccasion[] {
  const haystack = (promptHint ?? "").toLowerCase()
  if (!haystack.trim()) return []
  const found: CuratedHeroOccasion[] = []
  for (const [occasion, terms] of Object.entries(OCCASION_TERMS) as Array<[CuratedHeroOccasion, string[]]>) {
    if (terms.some((term) => haystack.includes(term))) found.push(occasion)
  }
  return found
}

const ALL_LANGS: Lang[] = ["en", "mr", "hi"]

// Category palettes mirror the category fallbacks used when assembling the flyer,
// so the curated hero, grid, and footer stay visually coherent.
const CATEGORY_PALETTE: Record<HeroLockCategory, TemplateStyle> = {
  PERSONAL_CARE: normalizeTemplatePalette({
    primary_color: "#BE185D",
    accent_color: "#F9A8D4",
    grid_bg: "#FCE7F3",
    card_bg: "#FFF7ED",
    grid_border_color: "#F9A8D4",
    price_badge_color: "#DC2626",
    discount_badge_bg: "#16A34A",
    footer_bg: "#4A102A",
    footer_text_color: "#FFF7ED",
    footer_accent_color: "#F9E4A8",
  }),
  SNACKS: normalizeTemplatePalette({
    primary_color: "#DC2626",
    accent_color: "#FACC15",
    grid_bg: "#FEF3C7",
    card_bg: "#FFF7ED",
    grid_border_color: "#F97316",
    price_badge_color: "#DC2626",
    discount_badge_bg: "#16A34A",
    footer_bg: "#78350F",
    footer_text_color: "#FFF7ED",
    footer_accent_color: "#FACC15",
  }),
  DAILY_STAPLES: normalizeTemplatePalette({
    primary_color: "#B45309",
    accent_color: "#FACC15",
    grid_bg: "#FEF3C7",
    card_bg: "#FFF7ED",
    grid_border_color: "#D97706",
    price_badge_color: "#DC2626",
    discount_badge_bg: "#15803D",
    footer_bg: "#78350F",
    footer_text_color: "#FFFBEB",
    footer_accent_color: "#FACC15",
  }),
  HOUSEHOLD_CLEANING: normalizeTemplatePalette({
    primary_color: "#0E7490",
    accent_color: "#A3E635",
    grid_bg: "#ECFEFF",
    card_bg: "#F8FAFC",
    grid_border_color: "#67E8F9",
    price_badge_color: "#DC2626",
    discount_badge_bg: "#15803D",
    footer_bg: "#164E63",
    footer_text_color: "#FFFFFF",
    footer_accent_color: "#D9F99D",
  }),
  FRESH_PRODUCE: normalizeTemplatePalette({
    primary_color: "#15803D",
    accent_color: "#FBBF24",
    grid_bg: "#ECFDF5",
    card_bg: "#FFF7ED",
    grid_border_color: "#84CC16",
    price_badge_color: "#EA580C",
    discount_badge_bg: "#166534",
    footer_bg: "#14532D",
    footer_text_color: "#FFFFFF",
    footer_accent_color: "#FDE68A",
  }),
  DAIRY_BREAKFAST: normalizeTemplatePalette({
    primary_color: "#2563EB",
    accent_color: "#FACC15",
    grid_bg: "#EFF6FF",
    card_bg: "#FFF7ED",
    grid_border_color: "#93C5FD",
    price_badge_color: "#DC2626",
    discount_badge_bg: "#0F766E",
    footer_bg: "#1E3A8A",
    footer_text_color: "#FFFFFF",
    footer_accent_color: "#FDE68A",
  }),
  BEVERAGES: normalizeTemplatePalette({
    primary_color: "#0277BD",
    accent_color: "#FDD835",
    grid_bg: "#E0F2FE",
    card_bg: "#FFFFFF",
    grid_border_color: "#7DD3FC",
    price_badge_color: "#DC2626",
    discount_badge_bg: "#15803D",
    footer_bg: "#0C4A6E",
    footer_text_color: "#FFFFFF",
    footer_accent_color: "#FDE68A",
  }),
  MIXED_SUPERMARKET: normalizeTemplatePalette({
    primary_color: "#C62828",
    accent_color: "#FFB300",
    grid_bg: "#FEF3C7",
    card_bg: "#FFF7ED",
    grid_border_color: "#F59E0B",
    price_badge_color: "#DC2626",
    discount_badge_bg: "#15803D",
    footer_bg: "#7F1D1D",
    footer_text_color: "#FFFFFF",
    footer_accent_color: "#FACC15",
  }),
}

export function curatedHeroPalette(category: HeroLockCategory): TemplateStyle {
  return CATEGORY_PALETTE[category] ?? CATEGORY_PALETTE.MIXED_SUPERMARKET
}

interface CuratedHeroSeed {
  id: string
  category: HeroLockCategory
  name: string
  name_mr: string
  description: string
  /** Deterministic, text-free background prompt (no baked words — the app renders the title). */
  imagePrompt: string
  occasions?: CuratedHeroOccasion[]
}

// Hand-authored curated heroes. Every HeroLockCategory has >= 3 evergreen heroes
// plus occasion variants where they matter (Valentine for personal care, festival
// for mixed, match for snacks, etc.). Image prompts deliberately avoid embedded
// text so the app's controlled overlay handles Marathi/Hindi/English titles.
const CURATED_HERO_SEEDS: CuratedHeroSeed[] = [
  // ---- Personal care / beauty ----
  {
    id: "beauty-hygiene-premium-flash",
    category: "PERSONAL_CARE",
    name: "Beauty & Hygiene Premium Flash",
    name_mr: "ब्युटी आणि हायजीन प्रीमियम फ्लॅश",
    description: "Premium personal-care flash-sale hero with a clean beauty-aisle mood.",
    imagePrompt:
      "premium Indian supermarket personal care aisle, glossy generic unbranded soap shampoo lotion cream skincare bottles, soft pink gold cream lighting, clean center-safe area, no text, no logos",
  },
  {
    id: "premium-beauty-care-sale",
    category: "PERSONAL_CARE",
    name: "Premium Beauty Care Sale",
    name_mr: "प्रीमियम ब्युटी केअर सेल",
    description: "Elegant beauty & personal-care sale hero in rose and gold tones.",
    imagePrompt:
      "elegant beauty and personal care counter, generic unbranded skincare moisturizer shampoo hygiene packs, rose gold cream palette, premium glossy retail mood, clean center-safe area, no text, no logos",
  },
  {
    id: "valentine-personal-care-deals",
    category: "PERSONAL_CARE",
    name: "Valentine Personal Care Deals",
    name_mr: "व्हॅलेंटाईन पर्सनल केअर ऑफर्स",
    description: "Valentine-themed personal-care hero with a romantic blush palette.",
    imagePrompt:
      "valentine beauty and personal care mood, generic unbranded skincare soap shampoo gift hampers, soft red pink rose petals romantic supermarket counter, clean center-safe area, no text, no logos",
    occasions: ["valentine"],
  },
  {
    id: "glow-together-couple-care",
    category: "PERSONAL_CARE",
    name: "Glow Together Couple Care",
    name_mr: "ग्लो टुगेदर कपल केअर",
    description: "Couple-care Valentine hero pairing his & hers grooming and beauty packs.",
    imagePrompt:
      "couple care valentine personal care hero, paired generic unbranded grooming and beauty bottles, warm rose blush tones, romantic premium supermarket mood, clean center-safe area, no text, no logos",
    occasions: ["valentine"],
  },
  // ---- Snacks / biscuits ----
  {
    id: "snack-party-flash-sale",
    category: "SNACKS",
    name: "Snack Party Flash Sale",
    name_mr: "स्नॅक पार्टी फ्लॅश सेल",
    description: "High-energy snacks hero with chips, namkeen and biscuit packs.",
    imagePrompt:
      "Indian supermarket snacks aisle, generic unbranded chips namkeen biscuit wafer chocolate packs, bright red yellow orange party energy, clean center-safe area, no text, no logos",
  },
  {
    id: "tea-time-biscuit-deals",
    category: "SNACKS",
    name: "Tea-Time Biscuit Deals",
    name_mr: "चहा-वेळ बिस्किट ऑफर्स",
    description: "Cozy tea-time hero for biscuits, cookies and namkeen.",
    imagePrompt:
      "tea time snack counter, generic unbranded biscuit cookie namkeen packs beside a warm cup, golden brown cozy palette, clean center-safe area, no text, no logos",
  },
  {
    id: "big-match-snack-stock-up",
    category: "SNACKS",
    name: "Big Match Snack Stock-Up",
    name_mr: "बिग मॅच स्नॅक स्टॉक-अप",
    description: "Match-night snacks hero for chips, wafers and party packs.",
    imagePrompt:
      "cricket match night snack spread, generic unbranded chips wafers namkeen party packs, stadium light energy red gold, clean center-safe area, no text, no logos",
    occasions: ["match", "weekend"],
  },
  // ---- Daily staples ----
  {
    id: "daily-staples-super-sale",
    category: "DAILY_STAPLES",
    name: "Daily Staples Super Sale",
    name_mr: "दैनंदिन वस्तूंवर खास ऑफर्स",
    description: "Everyday staples hero with atta, rice, dal and oil.",
    imagePrompt:
      "Indian kirana staples shelf, generic unbranded atta rice dal pulses cooking oil sugar bags and jars, warm earthy value palette, clean center-safe area, no text, no logos",
  },
  {
    id: "kitchen-essentials-stock-up",
    category: "DAILY_STAPLES",
    name: "Kitchen Essentials Stock-Up",
    name_mr: "स्वयंपाकघर स्टॉक-अप ऑफर्स",
    description: "Pantry stock-up hero for monthly grocery runs.",
    imagePrompt:
      "Indian household pantry stock-up, generic unbranded staples masala oil rice dal jars and packs, warm trustworthy grocery lighting, clean center-safe area, no text, no logos",
    occasions: ["weekend"],
  },
  {
    id: "pantry-power-sale",
    category: "DAILY_STAPLES",
    name: "Pantry Power Sale",
    name_mr: "पँट्री पॉवर सेल",
    description: "Bold pantry savings hero across staples and oils.",
    imagePrompt:
      "bold pantry savings hero, generic unbranded rice atta dal oil masala on supermarket shelves, rich red gold value palette, clean center-safe area, no text, no logos",
  },
  // ---- Household cleaning ----
  {
    id: "home-care-value-days",
    category: "HOUSEHOLD_CLEANING",
    name: "Home Care Value Days",
    name_mr: "होम केअर व्हॅल्यू डेज",
    description: "Bright cleaning & home-care hero for detergents and floor care.",
    imagePrompt:
      "Indian supermarket cleaning aisle, generic unbranded detergent dishwash floor cleaner laundry packs, bright blue green sparkle palette, clean center-safe area, no text, no logos",
  },
  {
    id: "sparkle-clean-deals",
    category: "HOUSEHOLD_CLEANING",
    name: "Sparkle Clean Deals",
    name_mr: "स्पार्कल क्लीन ऑफर्स",
    description: "Fresh sparkle home-cleaning hero.",
    imagePrompt:
      "fresh home cleaning hero, generic unbranded cleaner bottles dishwash detergent with sparkle highlights, clean blue white citrus palette, clean center-safe area, no text, no logos",
  },
  {
    id: "laundry-floor-care-sale",
    category: "HOUSEHOLD_CLEANING",
    name: "Laundry & Floor Care Sale",
    name_mr: "लाँड्री आणि फ्लोअर केअर सेल",
    description: "Laundry and floor-care value hero.",
    imagePrompt:
      "laundry and floor care value hero, generic unbranded detergent powder liquid floor cleaner packs, clean teal green palette, clean center-safe area, no text, no logos",
  },
  // ---- Fresh produce ----
  {
    id: "farm-fresh-feast",
    category: "FRESH_PRODUCE",
    name: "Farm Fresh Feast",
    name_mr: "शेतातील ताज्या भाज्या उत्सव",
    description: "Farm-to-table produce hero with crates of fruit and veg.",
    imagePrompt:
      "Indian fresh produce market, vibrant fruits and vegetables in baskets and crates, green daily-fresh palette, clean center-safe area, no text, no logos",
  },
  {
    id: "fresh-fruits-veggies-fest",
    category: "FRESH_PRODUCE",
    name: "Fresh Fruits & Veggies Fest",
    name_mr: "ताजी फळे आणि भाजीपाला फेस्ट",
    description: "Colorful fruit and vegetable festival hero.",
    imagePrompt:
      "colorful fresh fruit and vegetable display, tomatoes onions apples bananas leafy greens, bright farm-fresh palette, clean center-safe area, no text, no logos",
  },
  {
    id: "daily-fresh-produce-deals",
    category: "FRESH_PRODUCE",
    name: "Daily Fresh Produce Deals",
    name_mr: "रोजच्या ताज्या भाज्या ऑफर्स",
    description: "Everyday fresh produce deals hero.",
    imagePrompt:
      "daily fresh produce counter, neatly arranged generic fruits and vegetables, clean green grocery freshness, clean center-safe area, no text, no logos",
  },
  // ---- Dairy / breakfast ----
  {
    id: "dairy-breakfast-saver",
    category: "DAIRY_BREAKFAST",
    name: "Dairy & Breakfast Saver",
    name_mr: "डेअरी आणि नाश्ता ऑफर्स",
    description: "Morning dairy and breakfast hero.",
    imagePrompt:
      "Indian supermarket dairy and breakfast aisle, generic unbranded milk butter cheese paneer bread cereal eggs, cool clean morning palette, clean center-safe area, no text, no logos",
  },
  {
    id: "sunrise-breakfast-bash",
    category: "DAIRY_BREAKFAST",
    name: "Sunrise Breakfast Bash",
    name_mr: "सकाळचा नाश्ता बॅश",
    description: "Sunny morning breakfast specials hero.",
    imagePrompt:
      "sunny morning breakfast table, generic unbranded cereal milk eggs toast jam, warm sunrise yellow blue palette, clean center-safe area, no text, no logos",
  },
  {
    id: "morning-milk-and-more",
    category: "DAIRY_BREAKFAST",
    name: "Morning Milk & More",
    name_mr: "मॉर्निंग मिल्क अँड मोअर",
    description: "Fresh dairy counter hero for milk, curd and paneer.",
    imagePrompt:
      "fresh dairy counter, generic unbranded milk pouches curd tubs butter paneer, cool blue cream palette, clean center-safe area, no text, no logos",
  },
  // ---- Beverages ----
  {
    id: "cool-sips-beverage-sale",
    category: "BEVERAGES",
    name: "Cool Sips Beverage Sale",
    name_mr: "कूल सिप्स बेव्हरेज सेल",
    description: "Chilled beverages hero for soft drinks and juices.",
    imagePrompt:
      "Indian supermarket chilled beverages shelf, generic unbranded soft drink cola juice water bottles and tetra packs, cool blue refreshing palette, clean center-safe area, no text, no logos",
  },
  {
    id: "chilled-drinks-flash-deals",
    category: "BEVERAGES",
    name: "Chilled Drinks Flash Deals",
    name_mr: "चिल्ड ड्रिंक्स फ्लॅश ऑफर्स",
    description: "Flash-sale chilled drinks hero.",
    imagePrompt:
      "chilled drinks flash sale, generic unbranded cola juice soda bottles on ice, icy blue energy palette, clean center-safe area, no text, no logos",
  },
  {
    id: "summer-coolers-refresh",
    category: "BEVERAGES",
    name: "Summer Coolers Refresh",
    name_mr: "समर कूलर्स रिफ्रेश",
    description: "Summer coolers hero for the hot season.",
    imagePrompt:
      "summer coolers hero, generic unbranded cold drinks juices sherbet bottles with citrus and ice, bright summer palette, clean center-safe area, no text, no logos",
    occasions: ["summer"],
  },
  // ---- Mixed hypermarket (and festival grocery as a theme on mixed) ----
  {
    id: "weekend-big-deals",
    category: "MIXED_SUPERMARKET",
    name: "Weekend Big Deals",
    name_mr: "वीकेंड बिग ऑफर्स",
    description: "Bold weekend hypermarket savings hero.",
    imagePrompt:
      "Indian hypermarket weekend deals, overflowing shopping basket of generic unbranded grocery snacks staples dairy packs, bold red gold palette, clean center-safe area, no text, no logos",
    occasions: ["weekend"],
  },
  {
    id: "monthly-grocery-stock-up",
    category: "MIXED_SUPERMARKET",
    name: "Monthly Grocery Stock-Up",
    name_mr: "मासिक किराणा स्टॉक-अप",
    description: "Full-basket monthly grocery hero.",
    imagePrompt:
      "monthly grocery stock-up, organized supermarket shelves with generic unbranded staples snacks dairy cleaning personal care packs, clean hypermarket palette, clean center-safe area, no text, no logos",
  },
  {
    id: "super-savings-hypermarket",
    category: "MIXED_SUPERMARKET",
    name: "Super Savings Hypermarket",
    name_mr: "सुपर सेव्हिंग्ज हायपरमार्केट",
    description: "Energetic everyday hypermarket savings hero.",
    imagePrompt:
      "energetic hypermarket savings hero, shopping cart with mixed generic unbranded grocery products, vibrant red yellow value palette, clean center-safe area, no text, no logos",
  },
  {
    id: "festive-grocery-bonanza",
    category: "MIXED_SUPERMARKET",
    name: "Festive Grocery Bonanza",
    name_mr: "सणासुदीची मेगा बचत",
    description: "Festival-season grocery hero with warm celebration tones.",
    imagePrompt:
      "Indian festival grocery bonanza, generic unbranded sweets dry fruits gift packs staples on festive supermarket shelves, warm gold maroon diya lights, clean center-safe area, no text, no logos",
    occasions: ["festival"],
  },
]

function buildHero(seed: CuratedHeroSeed): CuratedHero {
  const url = heroImage(seed.imagePrompt)
  return {
    id: seed.id,
    category: seed.category,
    name: seed.name,
    name_mr: seed.name_mr,
    description: seed.description,
    hero_image_url: url,
    preview_image_url: url,
    palette: curatedHeroPalette(seed.category),
    occasions: seed.occasions ?? [],
    supportedLanguages: ALL_LANGS,
  }
}

export const CURATED_HEROES: CuratedHero[] = CURATED_HERO_SEEDS.map(buildHero)

export function getCuratedHeroById(id: string | null | undefined): CuratedHero | null {
  if (!id) return null
  return CURATED_HEROES.find((hero) => hero.id === id) ?? null
}

export function curatedHeroesForCategory(category: HeroLockCategory): CuratedHero[] {
  return CURATED_HEROES.filter((hero) => hero.category === category)
}

export interface MatchCuratedHeroesInput {
  category: HeroLockCategory
  /** User prompt/theme. Only steers occasion/mood — never the category. */
  promptHint?: string | null
  language?: string
  /** Desired number of options (clamped to 3..6). */
  limit?: number
}

export interface MatchCuratedHeroesResult {
  heroes: CuratedHero[]
  recommended: CuratedHero | null
  /** True when the basket category had fewer than 3 exact heroes and mixed fallbacks were added. */
  usedFallback: boolean
}

function scoreHero(hero: CuratedHero, occasions: CuratedHeroOccasion[], language: string): number {
  let score = 100 // exact category baseline
  const matchedOccasions = hero.occasions.filter((occasion) => occasions.includes(occasion))
  if (matchedOccasions.length) {
    score += 50 * matchedOccasions.length
  } else if (hero.occasions.length === 0) {
    // Evergreen heroes stay relevant for the category even with no occasion match.
    score += 8
  } else if (occasions.length) {
    // Occasion-specific hero but the user's occasion does not match it: slight demote.
    score -= 4
  }
  if (hero.supportedLanguages.includes(language as Lang)) score += 2
  return score
}

const MIN_OPTIONS = 3
const MAX_OPTIONS = 6

/**
 * Rank curated heroes for a basket. Category is authoritative: a personal-care
 * basket only ever returns personal-care heroes (never grocery/staples/snacks),
 * and the prompt only re-orders within the category by occasion. If a category
 * has fewer than 3 curated heroes, safe MIXED_SUPERMARKET heroes are appended as
 * fallbacks (flagged isFallback) so the UI always has options.
 */
export function matchCuratedHeroes(input: MatchCuratedHeroesInput): MatchCuratedHeroesResult {
  const language = input.language ?? "en"
  const occasions = detectOccasions(input.promptHint)
  const limit = Math.min(MAX_OPTIONS, Math.max(MIN_OPTIONS, input.limit ?? MAX_OPTIONS))

  const inCategory = curatedHeroesForCategory(input.category)
    .map((hero) => ({ ...hero, score: scoreHero(hero, occasions, language) }))
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))

  let usedFallback = false
  let ranked = inCategory

  if (inCategory.length < MIN_OPTIONS && input.category !== "MIXED_SUPERMARKET") {
    usedFallback = true
    const fallback = curatedHeroesForCategory("MIXED_SUPERMARKET")
      .map((hero) => ({ ...hero, isFallback: true, score: (scoreHero(hero, occasions, language) - 40) }))
      .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
    ranked = [...inCategory, ...fallback]
  }

  const heroes = ranked.slice(0, limit).map((hero, index) => ({ ...hero, recommended: index === 0 }))
  return {
    heroes,
    recommended: heroes[0] ?? null,
    usedFallback,
  }
}
