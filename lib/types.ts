export type Lang = "en" | "mr"

export type PaperSize = "A5" | "A4" | "A3" | "Social"

export interface TemplateCopyBlock {
  "hero.headline": string
  "hero.subheadline": string
  "hero.offerDate": string
  "hero.ctaLabel"?: string
  "footer.contactLabel": string
  "footer.termsText": string
  "cta.visitToday"?: string
  [key: string]: string | undefined
}

export interface FlyerZones {
  language: Lang
  copyOverrides: Record<string, string>
  templateSlug?: string
  hero: {
    backgroundImage: string | null
    headline: string
    subheadline: string
    offerDate: string
    logoVisible: boolean
    dateBadgeVisible: boolean
    dateBadgeColor: string
    overlayDarkness: number
    textColor: string
    textSize: "small" | "medium" | "large"
    textAlign: "left" | "center" | "right"
  }
  productGrid: {
    columns: 2 | 3 | 4 | 5 | "auto"
    productCount: number
    cardStyle: "white-rounded" | "boxed" | "minimal"
    priceBadgeStyle: "red-left" | "red-floating" | "boxed" | "pill"
    priceBadgeColor: string
    priceBadgeSize: number
    productAreaBackground: string
    cardBackground: string
    cardSpacing: number
    cardRadius: number
    imageScale: number
    showProductName: boolean
    showMRP: boolean
    showDiscount: boolean
    productIds: string[]
  }
  footer: {
    logoVisible: boolean
    socialIconsVisible: boolean
    qrVisible: boolean
    backgroundColor: string
    textColor: string
    customTermsText?: string
  }
}

export type TemplateCategory =
  | "festival"
  | "seasonal"
  | "weekend-offer"
  | "combo-offer"
  | "limited-time"
  | "trending"
  | "best-picks"
  | "new"
  | "general"

export type HeroSource =
  | { kind: "pollinations"; prompt: string; seed: number }
  | { kind: "upload"; data_url: string }
  | { kind: "url"; url: string }
  | { kind: "local"; slug: string; fallback?: { kind: "pollinations"; prompt: string; seed: number } }

export interface StoreProfile {
  id?: string
  name: string
  name_mr?: string | null
  tagline?: string | null
  tagline_mr?: string | null
  logo_url?: string | null
  logo_alignment: "left" | "center" | "right"
  logo_size: "small" | "medium" | "large"
  show_logo: boolean
  brand_primary_color: string
  brand_accent_color: string
  whatsapp_number?: string | null
  address?: string | null
  address_mr?: string | null
  currency: string
  price_code?: string | null
  default_paper_size: PaperSize
  default_language: Lang
}

export interface Product {
  id: string
  store_id?: string
  name: string
  name_mr?: string | null
  sku?: string | null
  category?: string | null
  category_mr?: string | null
  regular_price?: number | null
  sale_price: number
  unit?: string | null
  unit_mr?: string | null
  image_url?: string | null
  is_custom_image?: boolean
  image_source?: "bank" | "library" | "sample" | "custom-upload" | "fallback" | null
  updated_at?: string
}

export interface ImageBankItem {
  id?: string
  canonical_name: string
  display_name: string
  category?: string | null
  image_url: string
  aliases?: string[] | null
  brand?: string | null
  variants?: Array<{ name: string; image_url: string }> | null
}

export interface MyLibraryImage {
  id: string
  store_id?: string
  display_name: string
  name_mr?: string | null
  image_url: string
  original_url?: string | null
  is_bg_removed?: boolean
  category?: string | null
}

export interface ProductState {
  productId: string
  positionIndex: number
  image_url?: string | null
  custom_image_url?: string | null
  hidden?: boolean
  layout?: { x: number; y: number; w: number; h: number } | null
  override: {
    name?: string
    sale_price?: number
    regular_price?: number
    image_url?: string
    custom_image_url?: string
    unit?: string
    image_scale_pct?: number
  }
  visibility: {
    show_price: boolean
    show_mrp_label: boolean
    show_offer_badge: boolean
  }
  offer_badge: {
    type: "percentage" | "save" | "custom"
    custom_text?: string
    size_pct: number
  }
  pricing_container: {
    style_override: "default" | "compact-pill" | "boxed" | "floating-badge" | "strikethrough-stack"
    size_pct: number
  }
  pricing_container_size_pct?: number
  name_font_size_pct: number
  per_product_colors?: {
    price_bg?: string
    mrp_bg?: string
    badge_bg?: string
  }
}

export interface Flyer {
  id: string
  store_id?: string
  template_slug: string
  template_id?: string
  title: string
  valid_from: string
  valid_to: string
  paper_size: PaperSize
  primary_color: string
  accent_color: string
  price_text_color: string
  mrp_text_color: string
  price_container_hue: number
  mrp_container_hue: number
  pricing_container_size_pct: number
  offer_badge_size_pct: number
  product_name_font_size_pct: number
  product_states: ProductState[]
  grid_layout?: {
    mode: "grid" | "freeform"
    cells: Array<{ productId: string; x: number; y: number; w: number; h: number }>
  } | null
  editable_text_overrides: Record<string, string>
  header_image_url?: string | null
  header_background_color?: string | null
  show_date_container: boolean
  terms_background_color: string
  terms_background_image_url?: string | null
  zones?: FlyerZones | null
  language?: Lang
  copyOverrides?: Record<string, string>
  png_url?: string | null
  pdf_url?: string | null
  status: "draft" | "published"
}

export interface TemplateDefinition {
  slug: string
  name: string
  name_mr?: string
  description: string
  description_mr?: string
  title?: string
  subtitle?: string
  preview_image_url: string
  hero_image_url: string
  category: TemplateCategory
  tags: string[]
  product_slots: number
  supports_grid_edit: boolean
  is_pro: boolean
  badges: string[]
  sort_order: number
  vibe: string
  color_palette: {
    primary: string
    accent: string
  }
  defaultCopy: {
    en: TemplateCopyBlock
    mr?: TemplateCopyBlock
  }
  supportedLanguages: Lang[]
  hero_source?: HeroSource
  defaultZones: FlyerZones
  is_ai?: boolean
}
