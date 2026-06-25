// Deterministic product-name → category classifier for the store inventory.
//
// No AI: a plain, ordered keyword map so the same product always lands in the
// same bucket. Used when a flyer product is synced into inventory and carries no
// category of its own, so the Inventory module stays organized (biscuits,
// laundry, cleaning, dairy, …) instead of one big uncategorized list.
//
// Buckets reuse the simple lowercase names the bundled catalog already uses
// (dairy, snacks, staples, …) plus the everyday Indian-supermarket aisles the
// shopkeeper expects (biscuits, laundry, cleaning, personal care, …).

import { normalizeProductName } from "@/lib/product-normalize"

// Order matters: the FIRST matching bucket wins, so more specific buckets must
// come before the generic ones (e.g. a Cadbury "Dairy Milk" must classify as
// chocolate before the plain "milk" → dairy rule can claim it; an "Oreo …
// biscuit" must be biscuits before the "chocolate" rule).
const CATEGORY_KEYWORDS: ReadonlyArray<{ category: string; keywords: readonly string[] }> = [
  {
    category: "biscuits",
    keywords: [
      "biscuit", "cookie", "marie", "oreo", "parle g", "good day", "hide seek",
      "bourbon", "rusk", "krackjack", "monaco", "milk bikis", "little hearts",
      "nutrichoice", "digestive", "cream cracker", "50 50", "treat",
    ],
  },
  {
    category: "chocolate",
    keywords: [
      "chocolate", "dairy milk", "kitkat", "kit kat", "perk", "munch", "five star",
      "gems", "toffee", "candy", "eclairs", "nutella", "cadbury",
    ],
  },
  {
    category: "noodles",
    keywords: ["noodle", "maggi", "pasta", "vermicelli", "instant noodle"],
  },
  {
    category: "beverages",
    keywords: [
      "juice", "cola", "pepsi", "sprite", "fanta", "soda", "soft drink", "thums up",
      "thumsup", "frooti", "maaza", "slice", "mineral water", "tea", "coffee", "drink",
    ],
  },
  {
    category: "laundry",
    keywords: [
      "detergent", "surf", "ariel", "tide", "rin", "ghadi", "washing powder",
      "fabric", "wheel", "comfort", "ujala",
    ],
  },
  {
    category: "cleaning",
    keywords: [
      "harpic", "lizol", "vim", "cleaner", "phenyl", "toilet", "floor cleaner",
      "dishwash", "scrub", "colin", "domex", "bleach",
    ],
  },
  {
    category: "personal care",
    keywords: [
      "soap", "shampoo", "toothpaste", "colgate", "handwash", "lotion", "face cream",
      "deodorant", "sanitary", "lux", "dettol", "shower", "bodywash", "hair oil",
    ],
  },
  {
    category: "dairy",
    keywords: ["milk", "curd", "paneer", "butter", "ghee", "cheese", "dahi", "yogurt", "lassi"],
  },
  {
    category: "oil",
    keywords: ["oil", "refined", "sunflower", "mustard", "vanaspati"],
  },
  {
    category: "masala",
    keywords: ["masala", "spice", "turmeric", "haldi", "chilli", "mirchi", "garam", "jeera", "dhania"],
  },
  {
    category: "staples",
    keywords: ["rice", "atta", "flour", "dal", "pulses", "sugar", "salt", "besan", "poha", "sooji", "rava", "maida", "wheat"],
  },
  {
    category: "snacks",
    keywords: ["chips", "namkeen", "kurkure", "lays", "wafer", "popcorn", "bhujia", "sev", "mixture", "chivda"],
  },
  {
    category: "fruits",
    keywords: ["apple", "banana", "mango", "orange", "grapes", "fruit", "pomegranate", "watermelon"],
  },
  {
    category: "vegetables",
    keywords: ["tomato", "onion", "potato", "vegetable", "veggies", "brinjal", "cabbage", "carrot"],
  },
]

/**
 * Best-effort category for a product name. Returns a lowercase bucket name, or
 * null when nothing matches confidently (caller can then leave the category
 * blank rather than guess). Matching is on the normalized name (lowercase,
 * punctuation stripped, units unified) so "Parle-G", "PARLE G" and "Parle g"
 * all resolve identically.
 */
export function inferProductCategory(name: string | null | undefined): string | null {
  const normalized = normalizeProductName(name)
  if (!normalized) return null

  for (const { category, keywords } of CATEGORY_KEYWORDS) {
    if (keywords.some((keyword) => normalized.includes(keyword))) return category
  }
  return null
}
