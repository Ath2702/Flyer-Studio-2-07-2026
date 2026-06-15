export type CampaignType =
  | "daily-offer"
  | "weekend-offer"
  | "sunday-offer"
  | "weekly-offer"
  | "monthly-stock-up"
  | "special-offer"
  | "flash-sale"
  | "festival-offer"
  | "special-day-offer"
  | "seasonal-offer"

export type ProductCategory =
  | "general-grocery"
  | "staples"
  | "cooking-oil-ghee"
  | "masala-spices"
  | "tea-biscuits"
  | "snacks-namkeen"
  | "dairy-breakfast"
  | "beverages-coolers"
  | "beauty-personal-care"
  | "mens-grooming"
  | "bathroom-hygiene"
  | "laundry-care"
  | "kitchen-cleaning"
  | "toilet-cleaning"
  | "home-cleaning"
  | "fresh-produce"

export type TemplateTaxonomy = {
  campaign_type?: CampaignType
  campaign_label?: string
  primary_product_category?: ProductCategory | string
  product_categories?: string[]
  occasion_key?: string | null
  occasion_label?: string | null
}

export const CAMPAIGN_TYPES: Array<{ value: CampaignType; label: string }> = [
  { value: "daily-offer", label: "Daily Offer" },
  { value: "weekend-offer", label: "Weekend Offer" },
  { value: "sunday-offer", label: "Sunday Offer" },
  { value: "weekly-offer", label: "Weekly Offer" },
  { value: "monthly-stock-up", label: "Monthly Stock-Up" },
  { value: "special-offer", label: "Special Offer" },
  { value: "flash-sale", label: "Flash Sale" },
  { value: "festival-offer", label: "Festival Offer" },
  { value: "special-day-offer", label: "Special Day Offer" },
  { value: "seasonal-offer", label: "Seasonal Offer" },
]

export const PRODUCT_CATEGORIES: Array<{ value: ProductCategory; label: string; shortLabel: string }> = [
  { value: "general-grocery", label: "General Grocery", shortLabel: "General Grocery" },
  { value: "staples", label: "Staples", shortLabel: "Staples" },
  { value: "cooking-oil-ghee", label: "Cooking Oil & Ghee", shortLabel: "Oil & Ghee" },
  { value: "masala-spices", label: "Masala & Spices", shortLabel: "Masala & Spices" },
  { value: "tea-biscuits", label: "Tea & Biscuits", shortLabel: "Tea & Biscuits" },
  { value: "snacks-namkeen", label: "Snacks & Namkeen", shortLabel: "Snacks" },
  { value: "dairy-breakfast", label: "Dairy & Breakfast", shortLabel: "Dairy & Breakfast" },
  { value: "beverages-coolers", label: "Beverages & Coolers", shortLabel: "Beverages" },
  { value: "beauty-personal-care", label: "Beauty & Personal Care", shortLabel: "Beauty & Personal Care" },
  { value: "mens-grooming", label: "Men's Grooming", shortLabel: "Men's Grooming" },
  { value: "bathroom-hygiene", label: "Bathroom Hygiene", shortLabel: "Bathroom Hygiene" },
  { value: "laundry-care", label: "Laundry Care", shortLabel: "Laundry Care" },
  { value: "home-cleaning", label: "Home Cleaning", shortLabel: "Cleaning" },
  { value: "fresh-produce", label: "Fresh Fruits & Vegetables", shortLabel: "Fresh Produce" },
]

export const QUICK_TEMPLATE_FILTERS = [
  { value: "new", label: "New" },
  { value: "trending", label: "Trending" },
  { value: "best-picks", label: "Best Picks" },
  { value: "limited-time", label: "Limited Time" },
] as const

export type QuickTemplateFilter = (typeof QUICK_TEMPLATE_FILTERS)[number]["value"]

export const TEMPLATE_TAXONOMY_BY_SLUG: Record<string, TemplateTaxonomy> = {
  "beauty-hygiene-flash-deals": {
    campaign_type: "flash-sale",
    campaign_label: "Flash Sale",
    primary_product_category: "beauty-personal-care",
    product_categories: ["beauty-personal-care", "bathroom-hygiene"],
  },
  "hygiene-care-power-deals": {
    campaign_type: "special-offer",
    campaign_label: "Special Offer",
    primary_product_category: "bathroom-hygiene",
    product_categories: ["bathroom-hygiene", "beauty-personal-care"],
  },
  "hygiene-care-mega-savings": {
    campaign_type: "special-offer",
    campaign_label: "Special Offer",
    primary_product_category: "bathroom-hygiene",
    product_categories: ["bathroom-hygiene", "beauty-personal-care"],
  },
  "mens-grooming-premium-deals": {
    campaign_type: "special-offer",
    campaign_label: "Special Offer",
    primary_product_category: "mens-grooming",
    product_categories: ["mens-grooming", "beauty-personal-care"],
  },
  "daily-staples-super-sale": {
    campaign_type: "daily-offer",
    campaign_label: "Daily Offer",
    primary_product_category: "staples",
    product_categories: ["staples", "general-grocery"],
  },
  "daily-staples-super-sale-v2": {
    campaign_type: "daily-offer",
    campaign_label: "Daily Offer",
    primary_product_category: "staples",
    product_categories: ["staples", "general-grocery"],
  },
  "daily-staples-stock-up-sale": {
    campaign_type: "monthly-stock-up",
    campaign_label: "Monthly Stock-Up",
    primary_product_category: "staples",
    product_categories: ["staples", "general-grocery"],
  },
  "daily-staples-family-stock-up": {
    campaign_type: "monthly-stock-up",
    campaign_label: "Monthly Stock-Up",
    primary_product_category: "staples",
    product_categories: ["staples", "general-grocery"],
  },
  "weekend-big-deals": {
    campaign_type: "weekend-offer",
    campaign_label: "Weekend Offer",
    primary_product_category: "general-grocery",
    product_categories: ["general-grocery", "staples", "snacks-namkeen"],
  },
  "weekend-big-basket-deals": {
    campaign_type: "weekend-offer",
    campaign_label: "Weekend Offer",
    primary_product_category: "general-grocery",
    product_categories: ["general-grocery", "staples", "snacks-namkeen"],
  },
  "weekend-grocery-mega-savings": {
    campaign_type: "weekend-offer",
    campaign_label: "Weekend Offer",
    primary_product_category: "general-grocery",
    product_categories: ["general-grocery", "staples"],
  },
  "weekend-grocery-family-savings": {
    campaign_type: "weekend-offer",
    campaign_label: "Weekend Offer",
    primary_product_category: "general-grocery",
    product_categories: ["general-grocery", "staples"],
  },
  "cooking-oil-value-sale": {
    campaign_type: "special-offer",
    campaign_label: "Special Offer",
    primary_product_category: "cooking-oil-ghee",
    product_categories: ["cooking-oil-ghee"],
  },
  "cooking-oil-ghee-value-sale": {
    campaign_type: "special-offer",
    campaign_label: "Special Offer",
    primary_product_category: "cooking-oil-ghee",
    product_categories: ["cooking-oil-ghee"],
  },
  "cooking-oil-ghee-mega-value": {
    campaign_type: "special-offer",
    campaign_label: "Special Offer",
    primary_product_category: "cooking-oil-ghee",
    product_categories: ["cooking-oil-ghee"],
  },
  "masala-magic-mega-deals": {
    campaign_type: "special-offer",
    campaign_label: "Special Offer",
    primary_product_category: "masala-spices",
    product_categories: ["masala-spices", "staples"],
  },
  "kitchen-essentials-stock-up-sale": {
    campaign_type: "monthly-stock-up",
    campaign_label: "Monthly Stock-Up",
    primary_product_category: "staples",
    product_categories: ["staples", "cooking-oil-ghee", "masala-spices", "general-grocery"],
  },
  "kitchen-essentials-stock-up": {
    campaign_type: "monthly-stock-up",
    campaign_label: "Monthly Stock-Up",
    primary_product_category: "staples",
    product_categories: ["staples", "cooking-oil-ghee", "masala-spices", "general-grocery"],
  },
  "pantry-power-sale": {
    campaign_type: "monthly-stock-up",
    campaign_label: "Monthly Stock-Up",
    primary_product_category: "staples",
    product_categories: ["staples", "cooking-oil-ghee", "general-grocery"],
  },
  "dairy-breakfast-saver": {
    campaign_type: "daily-offer",
    campaign_label: "Daily Offer",
    primary_product_category: "dairy-breakfast",
    product_categories: ["dairy-breakfast"],
  },
  "breakfast-bonanza-week": {
    campaign_type: "weekly-offer",
    campaign_label: "Weekly Offer",
    primary_product_category: "dairy-breakfast",
    product_categories: ["dairy-breakfast", "tea-biscuits"],
  },
  "sunrise-breakfast-bash": {
    campaign_type: "daily-offer",
    campaign_label: "Daily Offer",
    primary_product_category: "dairy-breakfast",
    product_categories: ["dairy-breakfast", "tea-biscuits"],
  },
  "tea-time-biscuit-deals": {
    campaign_type: "daily-offer",
    campaign_label: "Daily Offer",
    primary_product_category: "tea-biscuits",
    product_categories: ["tea-biscuits", "snacks-namkeen"],
  },
  "tiffin-treasure-deals": {
    campaign_type: "daily-offer",
    campaign_label: "Daily Offer",
    primary_product_category: "snacks-namkeen",
    product_categories: ["snacks-namkeen", "tea-biscuits", "general-grocery"],
  },
  "laundry-power-detergent-deals": {
    campaign_type: "special-offer",
    campaign_label: "Special Offer",
    primary_product_category: "laundry-care",
    product_categories: ["laundry-care"],
  },
  "home-clean-power-deals": {
    campaign_type: "special-offer",
    campaign_label: "Special Offer",
    primary_product_category: "home-cleaning",
    product_categories: ["home-cleaning", "kitchen-cleaning", "toilet-cleaning"],
  },
  "home-care-value-days": {
    campaign_type: "special-offer",
    campaign_label: "Special Offer",
    primary_product_category: "home-cleaning",
    product_categories: ["home-cleaning", "kitchen-cleaning", "toilet-cleaning", "laundry-care"],
  },
  "household-value-days": {
    campaign_type: "special-offer",
    campaign_label: "Special Offer",
    primary_product_category: "home-cleaning",
    product_categories: ["home-cleaning", "kitchen-cleaning", "toilet-cleaning", "laundry-care", "beauty-personal-care"],
  },
  "summer-coolers-refresh-deals": {
    campaign_type: "seasonal-offer",
    campaign_label: "Seasonal Offer",
    primary_product_category: "beverages-coolers",
    product_categories: ["beverages-coolers"],
    occasion_key: "summer",
    occasion_label: "Summer",
  },
  "monsoon-mega-savings": {
    campaign_type: "seasonal-offer",
    campaign_label: "Seasonal Offer",
    primary_product_category: "general-grocery",
    product_categories: ["general-grocery", "seasonal-offer"],
    occasion_key: "monsoon",
    occasion_label: "Monsoon",
  },
  "rain-ready-savings": {
    campaign_type: "seasonal-offer",
    campaign_label: "Seasonal Offer",
    primary_product_category: "general-grocery",
    product_categories: ["general-grocery", "seasonal-offer"],
    occasion_key: "monsoon",
    occasion_label: "Monsoon",
  },
  "rain-rush-savings": {
    campaign_type: "seasonal-offer",
    campaign_label: "Seasonal Offer",
    primary_product_category: "general-grocery",
    product_categories: ["general-grocery", "seasonal-offer"],
    occasion_key: "monsoon",
    occasion_label: "Monsoon",
  },
  "monsoon-value-carnival": {
    campaign_type: "seasonal-offer",
    campaign_label: "Seasonal Offer",
    primary_product_category: "general-grocery",
    product_categories: ["general-grocery", "seasonal-offer"],
    occasion_key: "monsoon",
    occasion_label: "Monsoon",
  },
  "festive-grocery-bonanza": {
    campaign_type: "festival-offer",
    campaign_label: "Festival Offer",
    primary_product_category: "general-grocery",
    product_categories: ["general-grocery", "staples", "snacks-namkeen"],
  },
  "festive-savings-bonanza": {
    campaign_type: "festival-offer",
    campaign_label: "Festival Offer",
    primary_product_category: "general-grocery",
    product_categories: ["general-grocery", "staples"],
  },
  "flash-sale-limited-time": {
    campaign_type: "flash-sale",
    campaign_label: "Flash Sale",
    primary_product_category: "general-grocery",
    product_categories: ["general-grocery"],
  },
  "fresh-fruits-veggies-fest": {
    campaign_type: "daily-offer",
    campaign_label: "Daily Offer",
    primary_product_category: "fresh-produce",
    product_categories: ["fresh-produce"],
  },
  "fresh-harvest-fest": {
    campaign_type: "seasonal-offer",
    campaign_label: "Seasonal Offer",
    primary_product_category: "fresh-produce",
    product_categories: ["fresh-produce"],
  },
  "farm-fresh-feast": {
    campaign_type: "daily-offer",
    campaign_label: "Daily Offer",
    primary_product_category: "fresh-produce",
    product_categories: ["fresh-produce"],
  },
  "healthy-living-deals": {
    campaign_type: "special-offer",
    campaign_label: "Special Offer",
    primary_product_category: "general-grocery",
    product_categories: ["general-grocery", "fresh-produce"],
  },
  "healthy-living-picks": {
    campaign_type: "special-offer",
    campaign_label: "Special Offer",
    primary_product_category: "general-grocery",
    product_categories: ["general-grocery", "fresh-produce"],
  },
}

export function getTemplateTaxonomy(slug: string | undefined | null): TemplateTaxonomy | undefined {
  if (!slug) return undefined
  return TEMPLATE_TAXONOMY_BY_SLUG[slug] ?? TEMPLATE_TAXONOMY_BY_SLUG[slug.replace(/-mr$/, "")]
}
