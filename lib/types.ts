export type Lang = "en" | "mr" | "hi"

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

export type HeroRenderMode = "designed_image" | "editable_overlay"

// "bogo" = Buy 1 Get 1 Free (a fixed-label offer badge that needs no MRP).
// "custom" is retained for back-compat with older saved flyers.
export type OfferBadgeType = "percentage" | "save" | "custom" | "none" | "bogo"

export type PriceTagStyle = "retail_split" | "minimal" | "mrp_sale_save" | "clean" | "modern_chevron" | "custom"

export interface PricingSettings {
  show_price: boolean
  show_mrp: boolean
  show_offer_badge: boolean
  offer_badge_type: OfferBadgeType
  custom_offer_text?: string
  price_tag_style: PriceTagStyle
  price_position: "top-left" | "top-center" | "top-right"
  mrp_position: "inside_price_strip" | "above_price" | "left_block"
  offer_badge_position: "top-right" | "beside_price" | "bottom-right"
  price_badge_color: string
  price_text_color?: string
  mrp_badge_color: string
  offer_badge_color: string
  lock_price_positions: boolean
  price_badge_size: number
  mrp_badge_size: number
  offer_badge_size: number
  price_block_position?: {
    x: number
    y: number
  }
  offer_badge_block_position?: {
    x: number
    y: number
  }
}

export type DateBadgeMode = "preset" | "range" | "custom"
export type DateBadgePreset = "today" | "weekend" | "week"

export interface DateContainerSettings {
  enabled: boolean
  // Rendered string (single source of truth for display + export). Kept in sync
  // from the structured fields below so old flyers (text-only) still render.
  text: string
  position: "bottom-center" | "bottom-left" | "bottom-right" | "top-right"
  background_color: string
  text_color: string
  radius: number
  opacity: number
  font_size: number
  // Structured date controls (optional → backwards compatible with old flyers).
  mode?: DateBadgeMode
  preset?: DateBadgePreset
  start_date?: string // ISO yyyy-mm-dd
  end_date?: string // ISO yyyy-mm-dd
  // Advanced manual label; when set it overrides the generated text.
  text_override?: string
  // When true the user picked an explicit color; otherwise the flyer palette wins.
  background_color_override?: boolean
  text_color_override?: boolean
}

export interface TemplateStyle {
  primary_color: string
  accent_color: string
  header_background_color?: string
  price_badge_color: string
  discount_badge_bg: string
  discount_badge_color?: string
  mrp_badge_color?: string
  date_badge_color?: string
  grid_border_color: string
  grid_bg: string
  product_area_background_color?: string
  card_bg: string
  product_card_background_color?: string
  card_background_color?: string
  product_name_background_color?: string
  product_name_text_color?: string
  footer_bg: string
  footer_background_color?: string
  footer_text_color: string
  footer_accent_color: string
}

// Predefined product-grid layout styles. "uniform_*" tile every card the same
// size; "mosaic_spice" and "hero_mixed" mix card sizes for a less repetitive flyer.
export type ProductGridLayoutType =
  | "uniform_5x3"
  | "uniform_4x3"
  | "mosaic_spice"
  | "hero_mixed"

// Per-card size bucket used by mixed layouts to scale price/name/badge.
export type ProductCardSize = "small" | "medium" | "large" | "wide" | "tall"

export type QuickGridLayoutId =
  | "uniform-grid"
  | "hero-top-left"
  | "center-stage"
  | "twin-peaks"
  | "banner-breaker"
  | "mosaic"
  | "footer-feature"
  | "magazine-zigzag"
  | "checkerboard"
  | "railroad"

export type GridLayoutCell = {
  slot_index: number
  x: number
  y: number
  w: number
  h: number
}

export type FlyerGridLayout = {
  mode: "uniform" | "quick_layout" | "freeform"
  layout_id?: QuickGridLayoutId
  base_layout_id?: QuickGridLayoutId
  columns: number
  rows: number
  cells: GridLayoutCell[]
  updated_at: string
}

export interface FlyerZones {
  language: Lang
  copyOverrides: Record<string, string>
  templateSlug?: string
  style_json?: TemplateStyle | object
  pricing_settings?: PricingSettings
  store_overrides?: {
    logo_url?: string | null
    store_name?: string | null
    store_name_mr?: string | null
    address?: string | null
    address_mr?: string | null
    whatsapp_number?: string | null
    phone?: string | null
  }
  hero: {
    hero_mode?: HeroRenderMode
    show_logo_placeholder?: boolean
    show_headline_overlay?: boolean
    show_subheadline_overlay?: boolean
    show_date_badge?: boolean
    date_container?: DateContainerSettings
    backgroundImage: string | null
    // Hero image placement controls — how the uploaded/designed image sits inside the hero holder.
    hero_image_fit?: "fit" | "fill" | "crop"
    hero_image_scale?: number // 50..200, default 100
    hero_image_offset_x?: number // -100..100, default 0
    hero_image_offset_y?: number // -100..100, default 0
    headline: string
    subheadline: string
    offerDate: string
    logoVisible: boolean
    logo_position?: "top-left" | "top-center" | "top-right"
    logo_position_xy?: { x: number; y: number }
    logo_size?: "small" | "medium" | "large"
    logoPosition?: "top-left" | "top-center" | "top-right"
    logoSize?: "small" | "medium" | "large"
    dateBadgeVisible: boolean
    dateBadgeColor: string
    overlayDarkness: number
    textColor: string
    textSize: "small" | "medium" | "large"
    textAlign: "left" | "center" | "right"
    textFontFamily?: "system" | "Inter" | "Geist" | "Poppins"
    textFontWeight?: "500" | "700" | "900"
    textLetterSpacing?: number
    textShadow?: boolean
  }
  productGrid: {
    columns: 2 | 3 | 4 | 5 | "auto"
    gridLayoutType?: ProductGridLayoutType
    productCount: number
    cardStyle: "white-rounded" | "boxed" | "minimal"
    priceBadgeStyle: "standard_retail" | "classic_price_badge" | "red-left" | "red-floating" | "boxed" | "pill"
    priceBadgeColor: string
    discountBadgeBg?: string
    gridBorderColor?: string
    priceBadgeSize: number
    productAreaBackground: string
    productAreaBackgroundOverride?: boolean
    productAreaBackgroundManualOverride?: boolean
    cardBackground: string
    globalCardBackground?: string
    productNameBackground?: string
    productNameTextColor?: string
    cardSpacing: number
    cardRadius: number
    cardHeightScale?: number
    imageScale: number
    product_image_position?: {
      x: number
      y: number
    }
    showProductName: boolean
    showMRP: boolean
    showDiscount: boolean
    productIds: string[]
    grid_layout?: FlyerGridLayout | null
  }
  footer: {
    logoVisible: boolean
    socialIconsVisible: boolean
    qrVisible: boolean
    backgroundColor: string
    footerBackgroundOverride?: boolean
    footerBackgroundManualOverride?: boolean
    textColor: string
    // True only when the user explicitly picked a footer text color in the
    // editor. When false/undefined the resolver always re-derives text from the
    // current background so the footer stays readable across bg changes.
    footerTextColorOverride?: boolean
    accentColor?: string
    footerAccentColorOverride?: boolean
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
  currency_symbol?: string
  country_code?: string
  price_code?: string | null
  default_paper_size: PaperSize
  default_language: Lang
}

// How an inventory product's price was last set. "manual" = a price the owner
// typed in a basket; "import" = a CSV import; "catalog" = inherited from the
// image-bank/sample seed; null = never explicitly priced.
export type PriceSource = "manual" | "import" | "catalog" | null

export interface Product {
  id: string
  store_id?: string
  name: string
  name_mr?: string | null
  sku?: string | null
  barcode?: string | null
  category?: string | null
  category_mr?: string | null
  regular_price?: number | null
  sale_price: number
  unit?: string | null
  unit_mr?: string | null
  image_url?: string | null
  // Links an inventory row to an image-bank entry so picks made from the same
  // catalog item resolve back to the stored price without name matching.
  image_bank_id?: string | null
  is_custom_image?: boolean
  image_source?: "bank" | "library" | "sample" | "custom-upload" | "fallback" | null
  // Store-specific price memory metadata.
  price_source?: PriceSource
  last_price_updated_at?: string | null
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
  product_id?: string
  positionIndex: number
  slot_index?: number
  image_url?: string | null
  custom_image_url?: string | null
  image_bank_id?: string | null
  hidden?: boolean
  removed_from_flyer?: boolean
  card_background_color?: string
  card_background_color_override?: boolean
  card_transparent?: boolean
  image_scale?: number
  image_offset_x?: number
  image_offset_y?: number
  use_global_pricing?: boolean
  show_price?: boolean
  show_mrp?: boolean
  show_offer_badge?: boolean
  offer_badge_type?: OfferBadgeType
  custom_offer_text?: string
  price_badge_size?: number
  mrp_badge_size?: number
  offer_badge_size?: number
  pricing_container_style?: "global" | "classic_red" | "retail_split" | "pill" | "box" | "minimal" | "mrp_sale_save" | "clean" | "modern_chevron" | "custom"
  pricing_container_size?: number
  product_name_font_size?: number
  layout?: { x: number; y: number; w: number; h: number; col?: number; row?: number; col_span?: number; row_span?: number } | null
  override: {
    name?: string
    sale_price?: number | null
    regular_price?: number | null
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
    type: OfferBadgeType
    custom_text?: string
    size_pct: number
  }
  pricing_container: {
    style_override: "global" | "classic_red" | "retail_split" | "pill" | "box" | "minimal" | "mrp_sale_save" | "clean" | "modern_chevron" | "custom" | "default" | "compact-pill" | "boxed" | "floating-badge" | "strikethrough-stack"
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
  store_overrides?: {
    logo_url?: string | null
    store_name?: string | null
    store_name_mr?: string | null
    address?: string | null
    address_mr?: string | null
    whatsapp_number?: string | null
    phone?: string | null
  }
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
  hero_image_width?: number | null
  hero_image_height?: number | null
  hero_aspect_ratio?: number | null
  hero_asset_status?: "ok" | "warning" | "error"
  campaign_type?: string
  campaign_label?: string
  primary_product_category?: string
  product_categories?: string[]
  occasion_key?: string | null
  occasion_label?: string | null
  category: TemplateCategory
  tags: string[]
  product_slots: number
  grid_layout_type?: ProductGridLayoutType
  supports_grid_edit: boolean
  is_pro: boolean
  badges: string[]
  sort_order: number
  created_at?: string
  updated_at?: string
  vibe: string
  color_palette: {
    primary: string
    accent: string
  }
  style: TemplateStyle
  style_json?: TemplateStyle | object
  hero_mode: HeroRenderMode
  show_logo_placeholder: boolean
  show_headline_overlay: boolean
  show_subheadline_overlay: boolean
  show_date_badge: boolean
  defaultCopy: {
    en: TemplateCopyBlock
    hi?: TemplateCopyBlock
    mr?: TemplateCopyBlock
  }
  supportedLanguages: Lang[]
  // Language browse-mode metadata. `language` is the variant this template
  // belongs to ("en" by default). `template_group_key` ties an English template
  // to its Marathi variant (slug with the `-mr` suffix stripped).
  language?: Lang
  language_label?: string
  template_group_key?: string
  hero_source?: HeroSource
  defaultZones: FlyerZones
  is_ai?: boolean
  is_supabase?: boolean
}
