import type { PaperSize, QuickGridLayoutId, TemplateStyle } from "@/lib/types"

// Occasions and moods are internal only. The user never picks these directly.
export type AILabOccasion =
  | "weekend-sale"
  | "diwali"
  | "eid"
  | "holi"
  | "christmas"
  | "new-year"
  | "monsoon-fresh"
  | "school-season"
  | "summer-cool"
  | "harvest-festival"
  | "daily-fresh"
  | "month-end-savings"
  | "clearance"

export type AILabMood =
  | "bold-bright"
  | "festive-warm"
  | "clean-minimal"
  | "premium-dark"
  | "fresh-green"
  | "vibrant-fun"

export type AILabStyle =
  | "big-savings"
  | "family-value"
  | "premium-quality"
  | "local-trust"
  | "fresh-arrivals"

export type AILabHeroStyle = "products-only" | "people-products" | "store-aisle"
export type AILabVibe = "big-discount-energy" | "premium-clean" | "festival-colorful" | "fresh-daily-essentials"
export type AILabTextStyle = "bold-3d-retail-title" | "clean-modern-title" | "minimal-no-text"

export type AILabRegenerateReason =
  | "no_brand_logos"
  | "products_only"
  | "less_clutter"
  | "basket_strict"
  | "indian_market_style"
  | "reference_style"
  | "title_safe"

export interface AILabImageDirection {
  heroStyle: AILabHeroStyle
  vibe: AILabVibe
  textStyle: AILabTextStyle
  // Optional explicit supermarket category chip ("DAILY_STAPLES", etc.) that
  // locks the AI hero category. Null = derive from basket/products/description.
  category_lock?: import("@/lib/ai-lab/hero-category-rules").HeroLockCategory | null
}

export interface AILabInputs {
  basket_id: string
  language: string
  paper_size: PaperSize
  image_direction?: AILabImageDirection
  regenerate_reason?: AILabRegenerateReason
}

export interface AILabContext extends AILabInputs {
  occasion: AILabOccasion
  mood: AILabMood
  style: AILabStyle
  currency_symbol: string
  country_code: string
}

export interface AILabGenerationResult {
  hero_image_url: string
  offer_headline: string
  offer_subheadline: string
  offer_date_text: string
  primary_color: string
  accent_color: string
  card_background_color: string
  product_area_background: string
  footer_background_color: string
  footer_text_color: string
  price_badge_color: string
  offer_badge_color: string
  palette?: TemplateStyle
  recommended_layout: QuickGridLayoutId
  _raw_gemini_text?: string
}

export interface AILabSession {
  id: string
  inputs: AILabInputs
  result: AILabGenerationResult
  created_at: string
  edit_count: number
  flyer_id?: string
}

export interface AILabCredits {
  date: string
  generations_used: number
  generations_limit: number
  edits: Record<string, number>
}
