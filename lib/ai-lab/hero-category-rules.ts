// Deterministic AI hero category locking.
//
// The AI hero image must stay inside supermarket/kirana categories. Raw user
// text must NOT directly drive the image — a canonical supermarket category is
// derived first (basket > category chip > product names > user description),
// then category-specific allowed/blocked visuals are injected into the prompt.
// No AI is used for this derivation.

export type HeroLockCategory =
  | "DAILY_STAPLES"
  | "PERSONAL_CARE"
  | "SNACKS"
  | "BEVERAGES"
  | "HOUSEHOLD_CLEANING"
  | "DAIRY_BREAKFAST"
  | "FRESH_PRODUCE"
  | "MIXED_SUPERMARKET"

interface CategoryRule {
  label: string
  triggers: string[]
  allowedVisuals: string[]
  allowedScenes: string[]
  blockedVisuals: string[]
  /** Extra category-specific negative appended after the blocked list. */
  extraNegative?: string
}

export const HERO_CATEGORY_RULES: Record<Exclude<HeroLockCategory, "MIXED_SUPERMARKET">, CategoryRule> = {
  DAILY_STAPLES: {
    label: "DAILY STAPLES",
    triggers: [
      "daily staple",
      "daily staples",
      "grocery staples",
      "monthly stock",
      "monthly stock-up",
      "ration",
      "kirana",
      "kitchen essentials",
      "pantry",
      "ghar ka ration",
      "weekly grocery",
      "home essentials",
      // staple item names so product-name derivation also resolves here
      "atta",
      "wheat flour",
      "rice",
      "basmati",
      "dal",
      "pulses",
      "toor",
      "moong",
      "chana",
      "besan",
      "suji",
      "rava",
      "poha",
      "sugar",
      "salt",
      "masala",
      "cooking oil",
      "refined oil",
      "ghee",
      "grains",
    ],
    allowedVisuals: [
      "atta bags",
      "rice bags",
      "dal jars",
      "pulses",
      "cooking oil bottles and tins",
      "sugar",
      "salt",
      "tea",
      "masala boxes",
      "poha",
      "suji",
      "besan",
      "biscuits",
      "noodles",
      "grains",
      "pantry jars",
    ],
    allowedScenes: [
      "Indian supermarket grocery aisle",
      "Indian kirana store shelves",
      "grocery wholesale counter",
      "Indian household kitchen pantry",
      "clean supermarket staples section",
      "practical grocery store interior",
    ],
    blockedVisuals: [
      "cosmetics",
      "shampoo",
      "skincare",
      "lotion",
      "face cream",
      "makeup",
      "perfume",
      "soap bars",
      "jewellery",
      "fashion",
      "clothing",
      "electronics",
      "mobile phones",
      "luxury mall",
      "beauty store",
      "salon",
      "non-supermarket retail",
    ],
    extraNegative:
      "Do not show shampoo, lotion, face cream, soap, cosmetics, jewellery counters, makeup shelves, perfume bottles, beauty mall interiors, fashion shoppers, mobile phones, electronics, luxury retail counters, or non-grocery products.",
  },
  PERSONAL_CARE: {
    label: "PERSONAL CARE",
    triggers: [
      "soap",
      "shampoo",
      "conditioner",
      "cream",
      "lotion",
      "moisturizer",
      "moisturiser",
      "toothpaste",
      "shaving",
      "deodorant",
      "hygiene",
      "beauty",
      "grooming",
      "face wash",
      "skincare",
      "skin care",
      "handwash",
      "sanitizer",
    ],
    allowedVisuals: [
      "generic unbranded soap bars",
      "shampoo bottles",
      "lotion and cream tubs",
      "toothpaste and hygiene packs",
      "blank-label personal-care bottles",
    ],
    allowedScenes: [
      "Indian supermarket personal care aisle",
      "FMCG personal-care shelf",
      "normal grocery store personal-care section",
    ],
    blockedVisuals: [
      "jewellery shop",
      "luxury mall",
      "salon",
      "makeup boutique",
      "perfume boutique",
      "fashion store",
      "electronics",
    ],
  },
  SNACKS: {
    label: "SNACKS",
    triggers: [
      "chips",
      "namkeen",
      "biscuit",
      "biscuits",
      "chocolate",
      "chocolates",
      "noodles",
      "wafers",
      "wafer",
      "cookies",
      "cookie",
      "farsan",
    ],
    allowedVisuals: [
      "generic unbranded chips packs",
      "namkeen and farsan packs",
      "biscuit and cookie packs",
      "chocolate and wafer packs",
      "instant noodle packs",
    ],
    allowedScenes: ["Indian supermarket snacks aisle", "kirana snack shelf", "tea-time snack counter"],
    blockedVisuals: ["cosmetics", "skincare", "jewellery", "luxury mall", "salon", "fashion", "electronics"],
  },
  BEVERAGES: {
    label: "BEVERAGES",
    triggers: ["tea", "coffee", "soft drink", "soft drinks", "juice", "juices", "health drink", "cold drink", "cold drinks", "cola", "soda", "energy drink"],
    allowedVisuals: [
      "generic unbranded tea and coffee packs",
      "soft drink and cola bottles",
      "juice cartons and tetra packs",
      "health drink jars",
      "blank-label water and beverage bottles",
    ],
    allowedScenes: ["Indian supermarket beverages aisle", "chilled drinks shelf", "kirana beverage counter"],
    blockedVisuals: ["cosmetics", "skincare", "jewellery", "luxury mall", "salon", "fashion", "electronics"],
  },
  HOUSEHOLD_CLEANING: {
    label: "HOUSEHOLD CLEANING",
    triggers: ["detergent", "dishwash", "dish wash", "floor cleaner", "toilet cleaner", "phenyl", "cleaning", "laundry", "cleaner"],
    allowedVisuals: [
      "generic unbranded detergent packs",
      "dishwash bars and bottles",
      "floor and toilet cleaner bottles",
      "laundry and home-care packs",
    ],
    allowedScenes: ["Indian supermarket cleaning aisle", "home-care shelf", "kirana household-cleaning section"],
    blockedVisuals: ["cosmetics", "skincare", "jewellery", "luxury mall", "salon", "fashion", "electronics", "food products"],
  },
  DAIRY_BREAKFAST: {
    label: "DAIRY & BREAKFAST",
    triggers: ["milk", "curd", "dahi", "paneer", "cheese", "butter", "bread", "eggs", "egg", "cereal", "corn flakes", "jam", "honey"],
    allowedVisuals: [
      "generic unbranded milk cartons and pouches",
      "curd and paneer tubs",
      "butter and cheese packs",
      "bread, eggs, cereal, jam and honey",
    ],
    allowedScenes: ["Indian supermarket dairy and breakfast aisle", "fresh dairy counter", "morning breakfast shelf"],
    blockedVisuals: ["cosmetics", "skincare", "jewellery", "luxury mall", "salon", "fashion", "electronics"],
  },
  FRESH_PRODUCE: {
    label: "FRESH FRUITS & VEGETABLES",
    triggers: ["fruits", "fruit", "vegetables", "vegetable", "tomato", "onion", "potato", "apple", "banana", "leafy", "mango"],
    allowedVisuals: [
      "fresh Indian vegetables in baskets and crates",
      "fresh fruits such as apple, banana, mango",
      "leafy vegetables",
      "clean produce-market arrangement",
    ],
    allowedScenes: ["Indian supermarket fresh produce section", "vegetable and fruit market counter", "kirana produce display"],
    blockedVisuals: ["cosmetics", "skincare", "jewellery", "luxury mall", "salon", "fashion", "electronics"],
  },
}

// Global negative prompt applied to EVERY hero generation.
export const GLOBAL_HERO_NEGATIVE =
  "GLOBAL NEGATIVE: No cosmetics unless personal-care category is explicitly selected, no skincare unless personal-care category is explicitly selected, no shampoo unless personal-care category is explicitly selected, no beauty store, no jewellery, no fashion, no electronics, no luxury mall, no perfume shop, no salon, no non-supermarket retail, no random foreign product labels, no fake brand logos, no fake product labels, no unreadable text, no store logo, no prices, no footer, no product grid."

const DERIVE_PRIORITY: Array<Exclude<HeroLockCategory, "MIXED_SUPERMARKET">> = [
  "DAILY_STAPLES",
  "PERSONAL_CARE",
  "HOUSEHOLD_CLEANING",
  "DAIRY_BREAKFAST",
  "BEVERAGES",
  "SNACKS",
  "FRESH_PRODUCE",
]

export function isHeroLockCategory(value: unknown): value is HeroLockCategory {
  return (
    value === "MIXED_SUPERMARKET" ||
    (typeof value === "string" && value in HERO_CATEGORY_RULES)
  )
}

/** Match a free-text string to the best supermarket category (or null). */
export function matchHeroCategoryFromText(text: string | null | undefined): HeroLockCategory | null {
  const haystack = (text ?? "").toLowerCase()
  if (!haystack.trim()) return null

  let best: Exclude<HeroLockCategory, "MIXED_SUPERMARKET"> | null = null
  let bestScore = 0
  for (const category of DERIVE_PRIORITY) {
    const rule = HERO_CATEGORY_RULES[category]
    const score = rule.triggers.reduce((count, term) => (haystack.includes(term) ? count + 1 : count), 0)
    // Strict `>` keeps the higher-priority (earlier) category on ties.
    if (score > bestScore) {
      bestScore = score
      best = category
    }
  }
  return best
}

export interface DeriveHeroCategoryInput {
  /** Category derived from the basket — highest priority. */
  basketCategory?: HeroLockCategory | null
  /** Explicit UI category chip — second priority. */
  categoryChip?: HeroLockCategory | null
  /** Selected product names — third priority. */
  productNames?: string[]
  /** Free-text user description — lowest priority. */
  description?: string | null
}

/**
 * Resolve the locked supermarket category using the strict priority order:
 * basket category > explicit chip > product names > user description.
 * User free text can never override a basket/chip/product signal.
 */
export function deriveHeroCategory(input: DeriveHeroCategoryInput): HeroLockCategory {
  // 1. A specific basket category wins over everything.
  if (input.basketCategory && input.basketCategory !== "MIXED_SUPERMARKET") {
    return input.basketCategory
  }
  // 2. Explicit category chip.
  if (input.categoryChip && input.categoryChip !== "MIXED_SUPERMARKET") {
    return input.categoryChip
  }
  // 3. Product names.
  const fromProducts = matchHeroCategoryFromText((input.productNames ?? []).join(" "))
  if (fromProducts) return fromProducts
  // 4. User description — only when there is no basket signal at all, so free
  //    text cannot override a (mixed) basket.
  if (!input.basketCategory) {
    const fromDescription = matchHeroCategoryFromText(input.description ?? "")
    if (fromDescription) return fromDescription
  }
  return input.basketCategory ?? "MIXED_SUPERMARKET"
}

export interface HeroCategoryPrompt {
  positive: string
  negative: string
}

/** Build the positive + negative prompt blocks for a locked category. */
export function buildCategoryLockPrompt(category: HeroLockCategory): HeroCategoryPrompt {
  if (category === "MIXED_SUPERMARKET") {
    return {
      positive:
        "DERIVED SUPERMARKET CATEGORY: MIXED SUPERMARKET. Scene: clean Indian supermarket/kirana interior with organized shelves, baskets, carts and counters. Show only generic, unbranded, blank-label Indian FMCG grocery, staples, snacks, beverages, dairy, cleaning or personal-care packs that match the selected basket. Keep all packaging unbranded with blank or simple color labels and no readable product-pack text. Leave clean center-safe space for the app to render editable title text.",
      negative:
        "For this hero do not show: jewellery, fashion, clothing, electronics, mobile phones, luxury mall, beauty boutique, perfume boutique, salon, or any non-supermarket retail.",
    }
  }

  const rule = HERO_CATEGORY_RULES[category]
  const positive = `DERIVED SUPERMARKET CATEGORY: ${rule.label}. Scene: ${rule.allowedScenes.join(
    " or "
  )}. Show only generic, unbranded, blank-label ${rule.allowedVisuals.join(
    ", "
  )}. Warm Indian grocery-store lighting, practical supermarket shelves, high-conversion retail mood. Keep all packaging unbranded with blank or simple color labels and no readable product-pack text. Do not write product names on the packs. Leave clean center-safe space for the app to render editable title text.`

  const negative = `${category} NEGATIVE: do not show ${rule.blockedVisuals.join(", ")}.${
    rule.extraNegative ? ` ${rule.extraNegative}` : ""
  }`

  return { positive, negative }
}

// Human-friendly labels for the UI category chips.
export const HERO_CATEGORY_CHIP_OPTIONS: Array<{ value: HeroLockCategory; label: string }> = [
  { value: "DAILY_STAPLES", label: "Daily Staples" },
  { value: "SNACKS", label: "Snacks" },
  { value: "BEVERAGES", label: "Beverages" },
  { value: "PERSONAL_CARE", label: "Personal Care" },
  { value: "HOUSEHOLD_CLEANING", label: "Cleaning" },
  { value: "DAIRY_BREAKFAST", label: "Dairy & Breakfast" },
  { value: "FRESH_PRODUCE", label: "Fresh Fruits & Vegetables" },
]
