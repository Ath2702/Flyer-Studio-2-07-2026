import { localHeroPath, pollinationsSource, resolveHeroPreviewUrl, resolveHeroUrl, supabaseSlugHeroUrl } from "@/lib/template-assets"
import { DEFAULT_PRICING_SETTINGS } from "@/lib/discount"
import { normalizeDateContainerSettings } from "@/lib/hero-date"
import { DEFAULT_PRODUCT_IMAGE_SCALE } from "@/lib/product-controls"
import { getTemplatePalette, normalizeTemplatePalette } from "@/lib/template-palette"
import { getTemplateTaxonomy, type QuickTemplateFilter } from "@/lib/template-taxonomy"
import type { FlyerZones, HeroRenderMode, HeroSource, Lang, ProductGridLayoutType, TemplateCategory, TemplateCopyBlock, TemplateDefinition, TemplateStyle } from "@/lib/types"

export const AI_TEMPLATES_KEY = "ai_templates"

// localStorage cache of the Supabase `templates` rows (written by
// lib/supabase-templates.ts after a successful fetch). Read synchronously here so
// getBrowseCatalog / getTemplateBySlug stay sync for the editor + browser.
export const SUPABASE_TEMPLATES_CACHE_KEY = "supabase_templates_v1"
export const BROKEN_TEMPLATE_IMAGE_URLS_KEY = "template_broken_image_urls_v1"

// Templates whose pre-baked hero PNG contains Devanagari (Marathi) text. They
// must always render in Marathi mode even if the Supabase row says language=en,
// otherwise they leak into the English templates list. The `-mr` suffix variants
// are auto-covered by the `replace(/-mr$/, "")` in hasKnownMarathiArtworkSlug.
const MARATHI_ARTWORK_TEMPLATE_SLUGS = new Set([
  "pantry-kitchen-everyday-essentials",
  "cleaning-monsoon-home-care-essentials",
])

function hasKnownMarathiArtworkSlug(slug: string) {
  return slug.startsWith("marathi-") || MARATHI_ARTWORK_TEMPLATE_SLUGS.has(slug.replace(/-mr$/, ""))
}

// Keep this list empty unless each URL is verified public and returns HTTP 200.
// Broken launch-era URLs make template cards stall before falling back.
const TEMPLATE_IMAGE_URL_OVERRIDES: Partial<Record<string, string>> = {}

function templateImageOverride(slug: string | undefined): string | undefined {
  return slug ? TEMPLATE_IMAGE_URL_OVERRIDES[slug] : undefined
}

export function heroImage(prompt: string): string {
  return resolveHeroUrl(pollinationsSource(prompt))
}

function pollinationsHero(prompt: string) {
  const source = pollinationsSource(prompt)
  return {
    hero_source: source,
    hero_image_url: resolveHeroUrl(source),
  }
}

function localHero(slug: string, fallback: Extract<HeroSource, { kind: "pollinations" }>) {
  const source: HeroSource = { kind: "local", slug, fallback }
  return {
    hero_source: source,
    hero_image_url: resolveHeroUrl(source),
  }
}

type TemplateInput = Omit<
  TemplateDefinition,
  | "preview_image_url"
  | "supports_grid_edit"
  | "is_pro"
  | "sort_order"
  | "defaultZones"
  | "defaultCopy"
  | "supportedLanguages"
  | "style"
  | "style_json"
  | "hero_mode"
  | "show_logo_placeholder"
  | "show_headline_overlay"
  | "show_subheadline_overlay"
  | "show_date_badge"
> &
  Partial<
    Pick<
      TemplateDefinition,
      "defaultCopy" | "supportedLanguages" | "style" | "style_json" | "hero_mode" | "show_logo_placeholder" | "show_headline_overlay" | "show_subheadline_overlay" | "show_date_badge"
    >
  >

function gridColumns(productSlots: number): FlyerZones["productGrid"]["columns"] {
  if (productSlots >= 5) return 5
  if (productSlots >= 3) return productSlots as 3 | 4
  return 2
}

function createDefaultCopy(input: {
  name: string
  description: string
  title?: string
  subtitle?: string
  defaultCopy?: TemplateDefinition["defaultCopy"]
}): TemplateDefinition["defaultCopy"] {
  const en: TemplateCopyBlock = {
    "hero.headline": input.defaultCopy?.en?.["hero.headline"] ?? input.title ?? input.name.toUpperCase(),
    "hero.subheadline": input.defaultCopy?.en?.["hero.subheadline"] ?? input.subtitle ?? input.description,
    "hero.offerDate": input.defaultCopy?.en?.["hero.offerDate"] ?? "Valid this week",
    "hero.ctaLabel": input.defaultCopy?.en?.["hero.ctaLabel"] ?? "Visit today",
    "footer.contactLabel": input.defaultCopy?.en?.["footer.contactLabel"] ?? "Contact Us",
    "footer.termsText": input.defaultCopy?.en?.["footer.termsText"] ?? "Offers valid while stocks last. Images for illustration only.",
    "cta.visitToday": input.defaultCopy?.en?.["cta.visitToday"] ?? "Visit today",
  }

  return {
    en,
    ...(input.defaultCopy?.hi ? { hi: input.defaultCopy.hi } : {}),
    ...(input.defaultCopy?.mr ? { mr: input.defaultCopy.mr } : {}),
  }
}

export function createDefaultZones(input: {
  slug?: string
  name: string
  description: string
  title?: string
  subtitle?: string
  hero_image_url: string
  product_slots: number
  grid_layout_type?: ProductGridLayoutType
  color_palette: { primary: string; accent: string }
  style?: TemplateStyle
  hero_mode?: HeroRenderMode
  show_logo_placeholder?: boolean
  show_headline_overlay?: boolean
  show_subheadline_overlay?: boolean
  show_date_badge?: boolean
  defaultCopy?: TemplateDefinition["defaultCopy"]
}): FlyerZones {
  const copy = createDefaultCopy(input)
  const style = normalizeTemplatePalette(input.style ?? getTemplatePalette(input.slug, input.hero_image_url))
  const hero_mode = input.hero_mode ?? "designed_image"
  const show_logo_placeholder = input.show_logo_placeholder ?? true
  const show_headline_overlay = input.show_headline_overlay ?? hero_mode === "editable_overlay"
  const show_subheadline_overlay = input.show_subheadline_overlay ?? hero_mode === "editable_overlay"
  const show_date_badge = input.show_date_badge ?? hero_mode === "editable_overlay"

  return {
    language: "en",
    copyOverrides: {},
    templateSlug: input.slug,
    pricing_settings: {
      ...DEFAULT_PRICING_SETTINGS,
      price_badge_color: style.price_badge_color,
      offer_badge_color: style.discount_badge_bg,
    },
    hero: {
      hero_mode,
      show_logo_placeholder,
      show_headline_overlay,
      show_subheadline_overlay,
      show_date_badge,
      date_container: normalizeDateContainerSettings(null, {
        show_date_badge,
        offerDate: copy.en["hero.offerDate"],
        dateBadgeColor: style.accent_color,
      }),
      backgroundImage: input.hero_image_url,
      hero_image_fit: "fill",
      hero_image_scale: 100,
      hero_image_offset_x: 0,
      hero_image_offset_y: hero_mode === "designed_image" ? -80 : 0,
      headline: copy.en["hero.headline"],
      subheadline: copy.en["hero.subheadline"],
      offerDate: copy.en["hero.offerDate"],
      logoVisible: show_logo_placeholder,
      logo_position: "top-left",
      logo_size: "medium",
      logoPosition: "top-left",
      logoSize: "medium",
      dateBadgeVisible: show_date_badge,
      dateBadgeColor: style.accent_color,
      overlayDarkness: hero_mode === "designed_image" ? 0 : 0.28,
      textColor: "#ffffff",
      textSize: "large",
      textAlign: "left",
    },
      productGrid: {
        columns: input.grid_layout_type === "mosaic_spice" || input.grid_layout_type === "hero_mixed" ? 4 : gridColumns(input.product_slots),
        gridLayoutType: input.grid_layout_type ?? "uniform_5x3",
        productCount: input.product_slots,
      cardStyle: "boxed",
      priceBadgeStyle: "standard_retail",
      priceBadgeColor: style.price_badge_color,
      discountBadgeBg: style.discount_badge_bg,
      gridBorderColor: style.grid_border_color,
      priceBadgeSize: 0,
      productAreaBackground: style.grid_bg,
      // Card background is explicitly seeded from the template's card_bg (white /
      // off-white for every bundled template) on BOTH the legacy and the
      // "applies to all" field. Seeding globalCardBackground here makes a freshly
      // selected template deterministic — it never inherits a previous flyer's
      // card colour and never falls through to a resolver-derived tint.
      cardBackground: style.card_bg,
      globalCardBackground: style.card_bg,
      productNameTextColor: style.product_name_text_color ?? "#111827",
      cardSpacing: 4,
      cardRadius: 8,
      cardHeightScale: 1,
      // Default product image scale for new/default flyer grids — see
      // DEFAULT_PRODUCT_IMAGE_SCALE (125%). Existing saved flyers keep their own
      // persisted imageScale; per-product image_scale overrides multiply on top.
      imageScale: DEFAULT_PRODUCT_IMAGE_SCALE,
      product_image_position: { x: 0, y: 0 },
      showProductName: true,
      showMRP: true,
      showDiscount: true,
      productIds: [],
    },
    footer: {
      logoVisible: true,
      socialIconsVisible: true,
      qrVisible: false,
      backgroundColor: style.footer_bg,
      textColor: style.footer_text_color,
      accentColor: style.footer_accent_color,
      customTermsText: copy.en["footer.termsText"],
    },
  }
}

function template(input: TemplateInput, sort_order: number): TemplateDefinition {
  const taxonomy = getTemplateTaxonomy(input.template_group_key ?? input.slug)
  const defaultCopy = createDefaultCopy(input)
  const imageOverride = templateImageOverride(input.slug)
  const hero_image_url = imageOverride ?? input.hero_image_url
  const preview_image_url = imageOverride ?? (input.hero_source ? resolveHeroPreviewUrl(input.hero_source) : input.hero_image_url)
  const inputStyleJson = input.style_json as Record<string, unknown> | undefined
  const style = normalizeTemplatePalette(input.style ?? inputStyleJson ?? getTemplatePalette(input.slug, hero_image_url))
  const hero_mode = input.hero_mode ?? "designed_image"
  const show_logo_placeholder = input.show_logo_placeholder ?? true
  const show_headline_overlay = input.show_headline_overlay ?? hero_mode === "editable_overlay"
  const show_subheadline_overlay = input.show_subheadline_overlay ?? hero_mode === "editable_overlay"
  const show_date_badge = input.show_date_badge ?? hero_mode === "editable_overlay"

  const language: Lang = input.language ?? "en"

  return {
    ...input,
    campaign_type: input.campaign_type ?? taxonomy?.campaign_type,
    campaign_label: input.campaign_label ?? taxonomy?.campaign_label,
    primary_product_category: input.primary_product_category ?? taxonomy?.primary_product_category,
    product_categories: input.product_categories ?? taxonomy?.product_categories ?? [],
    occasion_key: input.occasion_key ?? taxonomy?.occasion_key,
    occasion_label: input.occasion_label ?? taxonomy?.occasion_label,
    style,
    style_json: inputStyleJson ?? style,
    hero_mode,
    show_logo_placeholder,
    show_headline_overlay,
    show_subheadline_overlay,
    show_date_badge,
    defaultCopy,
    supportedLanguages: input.supportedLanguages ?? ["en"],
    language,
    language_label: input.language_label ?? (language === "mr" ? "मराठी" : "English"),
    template_group_key: input.template_group_key ?? input.slug.replace(/-mr$/, ""),
    preview_image_url,
    hero_image_url,
    supports_grid_edit: true,
    is_pro: false,
    sort_order,
    defaultZones: createDefaultZones({ ...input, hero_image_url, defaultCopy, style, hero_mode, show_logo_placeholder, show_headline_overlay, show_subheadline_overlay, show_date_badge }),
  }
}

const POLLINATIONS_SEEDS: TemplateDefinition[] = [
  template(
    {
      slug: "weekend-big-deals",
      name: "Weekend Big Deals",
      description: "Bold red and gold 3x2 grid for six fast-moving offers.",
      title: "WEEKEND BIG DEALS",
      subtitle: "Fresh supermarket savings for your family basket.",
      product_slots: 6,
      category: "weekend-offer",
      tags: ["trending", "weekend"],
      badges: ["hot"],
      ...pollinationsHero("WEEKEND BIG DEALS bold typography, red gold burst, fireworks, sale banner"),
      color_palette: { primary: "#E11D2A", accent: "#FFD700" },
      vibe: "Bold red and gold",
    },
    1
  ),
  template(
    {
      slug: "festival-mega-sale",
      name: "Festival Mega Sale",
      description: "Gold and maroon festival flyer with four premium slots.",
      title: "FESTIVAL MEGA SALE",
      subtitle: "Celebrate with premium grocery deals and family favorites.",
      product_slots: 4,
      category: "festival",
      tags: ["festival", "trending"],
      badges: ["hot", "trending"],
      ...pollinationsHero("FESTIVAL MEGA SALE diwali diya lights, gold maroon, indian celebration, fireworks burst"),
      color_palette: { primary: "#9C1C1C", accent: "#F2A40D" },
      vibe: "Diwali lights",
    },
    2
  ),
  template(
    {
      slug: "monsoon-mega-savings",
      name: "Monsoon Mega Savings",
      description: "Rainy season grocery deals with umbrella and shopping cart hero.",
      title: "MONSOON MEGA SAVINGS",
      subtitle: "Rainy-day pantry picks at sunny prices.",
      product_slots: 15,
      category: "trending",
      tags: ["seasonal", "monsoon"],
      badges: ["trending"],
      ...pollinationsHero("MONSOON MEGA SAVINGS green typography, umbrella, shopping cart with groceries, rainy day, vibrant green"),
      color_palette: { primary: "#3E7C2E", accent: "#FFD700" },
      vibe: "Rainy season",
    },
    3
  ),
  template(
    {
      slug: "big-match-cricket",
      name: "Stock Up Big Match",
      description: "Cricket-themed snack and beverage flyer.",
      title: "STOCK UP FOR THE BIG MATCH",
      subtitle: "Snacks, drinks, and match-day essentials.",
      product_slots: 8,
      category: "limited-time",
      tags: ["sports", "cricket"],
      badges: ["hot"],
      ...pollinationsHero("STOCK UP FOR THE BIG MATCH cricket stadium lights, trophy, snacks bottles ball, gold red"),
      color_palette: { primary: "#C8102E", accent: "#FFB81C" },
      vibe: "Cricket stadium",
    },
    4
  ),
  template(
    {
      slug: "snack-up-chill-out",
      name: "Snack Up Chill Out",
      description: "Football and chill flyer for snacks and beverages.",
      title: "SNACK UP CHILL OUT",
      subtitle: "Cheer loud with party snacks and cold drinks.",
      product_slots: 10,
      category: "weekend-offer",
      tags: ["sports"],
      badges: ["hot"],
      ...pollinationsHero("SNACK UP CHILL OUT CHEER LOUD football stadium TV snacks beverages party"),
      color_palette: { primary: "#003F87", accent: "#FFCC00" },
      vibe: "Game night",
    },
    5
  ),
  template(
    {
      slug: "school-essentials",
      name: "Mega School Essentials Drop",
      description: "Back-to-school flyer for stationery, snacks, and tiffin items.",
      title: "MEGA SCHOOL ESSENTIALS DROP",
      subtitle: "Backpack-ready picks for busy school weeks.",
      product_slots: 12,
      category: "new",
      tags: ["school", "kids"],
      badges: ["new"],
      ...pollinationsHero("MEGA SCHOOL ESSENTIALS DROP backpacks notebooks pencils tiffin box, colorful purple blue gradient"),
      color_palette: { primary: "#6D28D9", accent: "#F472B6" },
      vibe: "Back to school",
    },
    6
  ),
  template(
    {
      slug: "fresh-today",
      name: "Fresh Today",
      description: "Green daily-fresh layout for fruits and vegetables.",
      title: "FRESH TODAY",
      subtitle: "Handpicked produce and chilled dairy offers for today.",
      product_slots: 8,
      category: "best-picks",
      tags: ["fresh", "daily"],
      badges: ["new"],
      ...pollinationsHero("FRESH TODAY vibrant green fruits vegetables farmers market, sun rays, today only badge"),
      color_palette: { primary: "#16A34A", accent: "#FFFFFF" },
      vibe: "Fresh green",
    },
    7
  ),
  template(
    {
      slug: "weekly-essentials",
      name: "Weekly Essentials",
      description: "Clean white 4x3 flyer for staple grocery runs.",
      title: "WEEKLY ESSENTIALS",
      subtitle: "Everyday basket staples in one clean list.",
      product_slots: 12,
      category: "weekend-offer",
      tags: ["weekly"],
      badges: [],
      ...pollinationsHero("WEEKLY ESSENTIALS clean white background, grocery basket overhead view, minimalist"),
      color_palette: { primary: "#1F2937", accent: "#FBBF24" },
      vibe: "Minimal essentials",
    },
    8
  ),
  template(
    {
      slug: "fish-so-fresh",
      name: "Fish So Fresh",
      description: "Seafood-focused flyer with fish market hero.",
      title: "FISH SO FRESH",
      subtitle: "Seafood-market picks with cool blue styling.",
      product_slots: 4,
      category: "best-picks",
      tags: ["seafood"],
      badges: ["hot"],
      ...pollinationsHero("FISH SO FRESH fish market display fresh seafood salmon prawns, ice bed, navy blue"),
      color_palette: { primary: "#1E3A8A", accent: "#06B6D4" },
      vibe: "Seafood fresh",
    },
    9
  ),
  template(
    {
      slug: "combo-pack",
      name: "Combo Pack",
      description: "Three-product bundle with plus signs and bundle pricing.",
      title: "COMBO PACK",
      subtitle: "Bundle more and save more.",
      product_slots: 3,
      category: "combo-offer",
      tags: ["combo", "bundle"],
      badges: ["trending"],
      ...pollinationsHero("COMBO PACK three products bundled with plus signs, orange gradient burst, save badge"),
      color_palette: { primary: "#EA580C", accent: "#FBBF24" },
      vibe: "Bundle offer",
    },
    10
  ),
  template(
    {
      slug: "single-hero-deal",
      name: "Single Hero Deal",
      description: "One XL product, deal-of-the-week pill.",
      title: "DEAL OF THE WEEK",
      subtitle: "One unbeatable headline offer for maximum impact.",
      product_slots: 1,
      category: "limited-time",
      tags: ["hero", "deal"],
      badges: ["hot"],
      ...pollinationsHero("DEAL OF THE WEEK single hero product spotlight, dramatic lighting, premium feel"),
      color_palette: { primary: "#7C2D12", accent: "#FBBF24" },
      vibe: "Hero product",
    },
    11
  ),
  template(
    {
      slug: "double-the-delight",
      name: "Double The Delight",
      description: "Buy more save more flyer with half-price hook.",
      title: "DOUBLE THE DELIGHT",
      subtitle: "Half the price energy for paired grocery deals.",
      product_slots: 4,
      category: "combo-offer",
      tags: ["combo"],
      badges: ["hot", "trending"],
      ...pollinationsHero("DOUBLE THE DELIGHT HALF THE PRICE rice oil grocery bundle, red yellow burst"),
      color_palette: { primary: "#DC2626", accent: "#FEF08A" },
      vibe: "Half the price",
    },
    12
  ),
]

// Mixed-size layout templates. These ship a non-uniform productGrid
// (mosaic / hero) via grid_layout_type so the flyer looks less repetitive.
const MIXED_TEMPLATES: TemplateDefinition[] = [
  template(
    {
      slug: "mosaic-spice-grid",
      name: "Mosaic Spice Grid",
      description: "Mixed-size mosaic flyer for masala and premium spices.",
      title: "MASALA MOSAIC SALE",
      subtitle: "Premium spices and everyday masala, mixed and matched.",
      product_slots: 10,
      grid_layout_type: "mosaic_spice",
      category: "trending",
      tags: ["masala", "spices", "premium", "mosaic"],
      badges: ["new"],
      ...pollinationsHero("MASALA MOSAIC premium indian spices masala powders, warm red gold, mosaic grocery flyer"),
      color_palette: { primary: "#B71C1C", accent: "#FFB300" },
      vibe: "Spice mosaic",
    },
    100
  ),
  template(
    {
      slug: "hero-mixed-grid",
      name: "Hero Mixed Grid",
      description: "One large feature product with a grid of supporting deals.",
      title: "MEGA WEEKEND DEALS",
      subtitle: "One hero offer, plenty more to fill your basket.",
      product_slots: 9,
      grid_layout_type: "hero_mixed",
      category: "weekend-offer",
      tags: ["hero", "mixed", "featured", "deals"],
      badges: ["new"],
      ...pollinationsHero("MEGA WEEKEND DEALS hero product spotlight grocery flyer, red gold burst, featured deal"),
      color_palette: { primary: "#C62828", accent: "#FFD54F" },
      vibe: "Hero mixed deals",
    },
    101
  ),
]

type ClientTemplateInput = {
  slug: string
  name: string
  name_mr: string
  description: string
  title: string
  subtitle: string
  mrTitle: string
  mrSubtitle: string
  category: TemplateCategory
  tags: string[]
  badges: string[]
  product_slots?: number
  fallbackPrompt: string
  color_palette: { primary: string; accent: string }
  vibe: string
  sort_order: number
}

function clientCopy(input: Pick<ClientTemplateInput, "title" | "subtitle" | "mrTitle" | "mrSubtitle">): TemplateDefinition["defaultCopy"] {
  return {
    en: {
      "hero.headline": input.title,
      "hero.subheadline": input.subtitle,
      "hero.offerDate": "This Week Only",
      "hero.ctaLabel": "Visit today",
      "footer.contactLabel": "Contact Us",
      "footer.termsText": "Offers valid while stocks last.",
      "cta.visitToday": "Visit today",
    },
    mr: {
      "hero.headline": input.mrTitle,
      "hero.subheadline": input.mrSubtitle,
      "hero.offerDate": "फक्त या आठवड्यासाठी",
      "hero.ctaLabel": "आजच भेट द्या",
      "footer.contactLabel": "संपर्क करा",
      "footer.termsText": "ऑफर्स स्टॉक उपलब्ध असेपर्यंत वैध आहेत.",
      "cta.visitToday": "आजच भेट द्या",
    },
  }
}

function clientTemplate(input: ClientTemplateInput): TemplateDefinition {
  return template(
    {
      slug: input.slug,
      name: input.name,
      name_mr: input.name_mr,
      description: input.description,
      title: input.title,
      subtitle: input.subtitle,
      product_slots: input.product_slots ?? 15,
      category: input.category,
      tags: input.tags,
      badges: input.badges,
      ...localHero(input.slug, pollinationsSource(input.fallbackPrompt)),
      color_palette: input.color_palette,
      vibe: input.vibe,
      defaultCopy: clientCopy(input),
      supportedLanguages: ["en", "mr"],
    },
    input.sort_order
  )
}

const CLIENT_TEMPLATES: TemplateDefinition[] = [
  clientTemplate({
    slug: "weekend-big-deals",
    name: "Weekend Big Deals",
    name_mr: "वीकेंड स्पेशल ऑफर्स",
    description: "Bold 3x2 weekend savings flyer.",
    title: "WEEKEND BIG DEALS",
    subtitle: "Save big this weekend.",
    mrTitle: "वीकेंड स्पेशल ऑफर्स",
    mrSubtitle: "या वीकेंडला मोठी बचत.",
    category: "weekend-offer",
    tags: ["weekend", "trending"],
    badges: ["hot", "trending"],
    fallbackPrompt: "WEEKEND BIG DEALS bold typography, red gold burst, fireworks, sale banner",
    color_palette: { primary: "#C62828", accent: "#FFB300" },
    vibe: "Bold weekend savings",
    sort_order: 0,
  }),
  clientTemplate({
    slug: "monsoon-mega-savings",
    name: "Monsoon Mega Savings",
    name_mr: "पावसाळी महासवलत",
    description: "Rainy season grocery deals.",
    title: "MONSOON MEGA SAVINGS",
    subtitle: "Fresh deals for the rainy season.",
    mrTitle: "पावसाळी महासवलत",
    mrSubtitle: "पावसाळ्यातील खास किराणा ऑफर्स.",
    category: "seasonal",
    tags: ["monsoon", "seasonal"],
    badges: ["trending", "new"],
    fallbackPrompt: "MONSOON MEGA SAVINGS green typography, umbrella, shopping cart with groceries, rainy day, vibrant green",
    color_palette: { primary: "#1E88E5", accent: "#FFEB3B" },
    vibe: "Rainy season savings",
    sort_order: 1,
  }),
  clientTemplate({
    slug: "fresh-fruits-veggies-fest",
    name: "Fresh Fruits & Veggies Fest",
    name_mr: "ताजी फळे आणि भाजीपाला",
    description: "Vibrant fruit and vegetable festival flyer.",
    title: "FRESH FRUITS & VEGGIES FEST",
    subtitle: "Farm-fresh, every day.",
    mrTitle: "ताजी फळे आणि भाजीपाला",
    mrSubtitle: "शेतातून थेट तुमच्या टेबलवर.",
    category: "best-picks",
    tags: ["fresh", "produce", "fruits", "vegetables"],
    badges: ["hot", "new"],
    fallbackPrompt: "FRESH FRUITS AND VEGGIES FEST vibrant produce market, colorful fruits vegetables, farm fresh grocery flyer",
    color_palette: { primary: "#43A047", accent: "#FBC02D" },
    vibe: "Fresh produce festival",
    sort_order: 2,
  }),
  clientTemplate({
    slug: "dairy-breakfast-saver",
    name: "Dairy & Breakfast Saver",
    name_mr: "डेअरी आणि नाश्ता ऑफर्स",
    description: "Morning essentials - milk, butter, cereal, breakfast items.",
    title: "DAIRY & BREAKFAST SAVER",
    subtitle: "Start your day with savings.",
    mrTitle: "डेअरी आणि नाश्ता ऑफर्स",
    mrSubtitle: "दिवसाची सुरुवात बचतीने.",
    category: "best-picks",
    tags: ["dairy", "breakfast"],
    badges: ["new"],
    fallbackPrompt: "DAIRY AND BREAKFAST SAVER milk butter cereal eggs breakfast grocery flyer, sunny morning kitchen",
    color_palette: { primary: "#FB8C00", accent: "#FFD54F" },
    vibe: "Morning essentials",
    sort_order: 3,
  }),
  clientTemplate({
    slug: "kitchen-essentials-stock-up",
    name: "Kitchen Essentials Stock-Up Sale",
    name_mr: "स्वयंपाकघरासाठी खास ऑफर्स",
    description: "Pantry stock-up - oils, spices, masala, staples.",
    title: "KITCHEN ESSENTIALS STOCK-UP SALE",
    subtitle: "Pantry savings, all in one place.",
    mrTitle: "स्वयंपाकघरासाठी खास ऑफर्स",
    mrSubtitle: "किराणा खरेदी एका ठिकाणी.",
    category: "trending",
    tags: ["kitchen", "essentials", "pantry"],
    badges: ["hot", "trending"],
    fallbackPrompt: "KITCHEN ESSENTIALS STOCK UP SALE oils spices masala rice dal pantry grocery flyer, rich colors",
    color_palette: { primary: "#6A1B9A", accent: "#FFB300" },
    vibe: "Pantry stock-up",
    sort_order: 4,
  }),
  clientTemplate({
    slug: "festive-grocery-bonanza",
    name: "Festive Grocery Bonanza",
    name_mr: "सणासुदीची मेगा बचत",
    description: "Festival-season grocery flyer.",
    title: "FESTIVE GROCERY BONANZA",
    subtitle: "Celebrate with savings.",
    mrTitle: "सणासुदीची मेगा बचत",
    mrSubtitle: "सणासुदीच्या खास ऑफर्स.",
    category: "festival",
    tags: ["festival", "festive"],
    badges: ["hot", "trending"],
    fallbackPrompt: "FESTIVE GROCERY BONANZA indian festival grocery flyer, diyas lights gold maroon, celebration savings",
    color_palette: { primary: "#C62828", accent: "#FFD54F" },
    vibe: "Festive grocery",
    sort_order: 5,
  }),
  clientTemplate({
    slug: "household-value-days",
    name: "Household Value Days",
    name_mr: "घरगुती गरजेच्या वस्तूंवर ऑफर्स",
    description: "Cleaning, detergents, personal-care value packs.",
    title: "HOUSEHOLD VALUE DAYS",
    subtitle: "Essentials priced to please.",
    mrTitle: "घरगुती गरजेच्या वस्तूंवर ऑफर्स",
    mrSubtitle: "खास किमतीत आवश्यक वस्तू.",
    category: "best-picks",
    tags: ["household", "cleaning", "personal-care"],
    badges: ["new"],
    fallbackPrompt: "HOUSEHOLD VALUE DAYS cleaning detergent personal care supermarket flyer, clean blue yellow value packs",
    color_palette: { primary: "#0288D1", accent: "#FFEB3B" },
    vibe: "Household value",
    sort_order: 6,
  }),
  clientTemplate({
    slug: "daily-staples-super-sale",
    name: "Daily Staples Super Sale",
    name_mr: "दैनंदिन वस्तूंवर खास ऑफर्स",
    description: "Rice, atta, dal, oil - everyday savings.",
    title: "DAILY STAPLES SUPER SALE",
    subtitle: "Stock up your kitchen for less.",
    mrTitle: "दैनंदिन वस्तूंवर खास ऑफर्स",
    mrSubtitle: "किराणासाठी मोठी बचत.",
    category: "weekend-offer",
    tags: ["staples", "daily"],
    badges: ["trending"],
    fallbackPrompt: "DAILY STAPLES SUPER SALE rice atta dal oil everyday grocery savings flyer, orange gold",
    color_palette: { primary: "#FB8C00", accent: "#FBC02D" },
    vibe: "Daily staples",
    sort_order: 7,
  }),
  clientTemplate({
    slug: "healthy-living-deals",
    name: "Healthy Living Deals",
    name_mr: "हेल्दी लिव्हिंग ऑफर्स",
    description: "Health foods, organic, supplements, wellness items.",
    title: "HEALTHY LIVING DEALS",
    subtitle: "Eat better, save more.",
    mrTitle: "हेल्दी लिव्हिंग ऑफर्स",
    mrSubtitle: "आरोग्यदायी निवड, खास बचत.",
    category: "best-picks",
    tags: ["health", "wellness", "organic"],
    badges: ["new"],
    fallbackPrompt: "HEALTHY LIVING DEALS organic health foods wellness supermarket flyer, green fresh natural",
    color_palette: { primary: "#2E7D32", accent: "#FBC02D" },
    vibe: "Healthy living",
    sort_order: 8,
  }),
  clientTemplate({
    slug: "rain-rush-savings",
    name: "Rain Rush Savings",
    name_mr: "पावसाळी रश ऑफर्स",
    description: "Monsoon grocery rush with vibrant rain-day visuals.",
    title: "RAIN RUSH SAVINGS",
    subtitle: "Stock up before the next shower.",
    mrTitle: "पावसाळी रश ऑफर्स",
    mrSubtitle: "पुढच्या पावसाआधी भरून ठेवा.",
    category: "seasonal",
    tags: ["monsoon", "seasonal", "rain"],
    badges: ["new"],
    fallbackPrompt: "RAIN RUSH SAVINGS monsoon grocery flyer, rain drops umbrella, blue green vibrant",
    color_palette: { primary: "#0277BD", accent: "#FDD835" },
    vibe: "Monsoon rush",
    sort_order: 9,
  }),
  clientTemplate({
    slug: "farm-fresh-feast",
    name: "Farm Fresh Feast",
    name_mr: "शेतातील ताज्या भाज्या उत्सव",
    description: "Farm-to-table produce flyer with rustic visuals.",
    title: "FARM FRESH FEAST",
    subtitle: "Straight from the farm to your table.",
    mrTitle: "शेतातील ताज्या भाज्या उत्सव",
    mrSubtitle: "शेतातून थेट तुमच्या स्वयंपाकघरात.",
    category: "best-picks",
    tags: ["fresh", "produce", "farm"],
    badges: ["new"],
    fallbackPrompt: "FARM FRESH FEAST farm to table produce flyer, green wooden crates vegetables fruits",
    color_palette: { primary: "#558B2F", accent: "#FFB300" },
    vibe: "Farm fresh",
    sort_order: 10,
  }),
  clientTemplate({
    slug: "sunrise-breakfast-bash",
    name: "Sunrise Breakfast Bash",
    name_mr: "सकाळचा नाश्ता ऑफर्स",
    description: "Morning breakfast specials flyer with sunny vibes.",
    title: "SUNRISE BREAKFAST BASH",
    subtitle: "Wake up to morning savings.",
    mrTitle: "सकाळचा नाश्ता ऑफर्स",
    mrSubtitle: "सकाळची सुरुवात बचतीने.",
    category: "best-picks",
    tags: ["breakfast", "morning", "dairy"],
    badges: ["new"],
    fallbackPrompt: "SUNRISE BREAKFAST BASH morning breakfast flyer, sunny orange yellow, cereal milk eggs toast",
    color_palette: { primary: "#EF6C00", accent: "#FFD54F" },
    vibe: "Morning bash",
    sort_order: 11,
  }),
  clientTemplate({
    slug: "monsoon-value-carnival",
    name: "Monsoon Value Carnival",
    name_mr: "पावसाळी मेगा ऑफर्स",
    description: "Monsoon-themed grocery carnival with bold offers.",
    title: "MONSOON VALUE CARNIVAL",
    subtitle: "Big rainy-day savings on every aisle.",
    mrTitle: "पावसाळी मेगा ऑफर्स",
    mrSubtitle: "पावसाळ्यात प्रत्येक वस्तूवर बचत.",
    category: "seasonal",
    tags: ["monsoon", "carnival", "seasonal"],
    badges: ["hot", "trending"],
    fallbackPrompt: "MONSOON VALUE CARNIVAL monsoon grocery flyer carnival, umbrella rain blue green festive",
    color_palette: { primary: "#1565C0", accent: "#FBC02D" },
    vibe: "Monsoon carnival",
    sort_order: 12,
  }),
  clientTemplate({
    slug: "fresh-harvest-fest",
    name: "Fresh Harvest Fest",
    name_mr: "ताज्या पिकाचा उत्सव",
    description: "Harvest-season produce festival flyer.",
    title: "FRESH HARVEST FEST",
    subtitle: "Celebrate the harvest with fresh deals.",
    mrTitle: "ताज्या पिकाचा उत्सव",
    mrSubtitle: "ताज्या पिकाच्या खास ऑफर्स.",
    category: "best-picks",
    tags: ["fresh", "harvest", "produce"],
    badges: ["new"],
    fallbackPrompt: "FRESH HARVEST FEST harvest produce flyer, baskets vegetables fruits autumn warm tones",
    color_palette: { primary: "#388E3C", accent: "#F9A825" },
    vibe: "Harvest fest",
    sort_order: 13,
  }),
  clientTemplate({
    slug: "breakfast-bonanza-week",
    name: "Breakfast Bonanza Week",
    name_mr: "नाश्ता बोनान्झा आठवडा",
    description: "Week-long breakfast deals on dairy, cereal, eggs.",
    title: "BREAKFAST BONANZA WEEK",
    subtitle: "A whole week of morning savings.",
    mrTitle: "नाश्ता बोनान्झा आठवडा",
    mrSubtitle: "संपूर्ण आठवडा सकाळची बचत.",
    category: "weekend-offer",
    tags: ["breakfast", "weekly"],
    badges: ["hot"],
    fallbackPrompt: "BREAKFAST BONANZA WEEK breakfast grocery flyer, cereal milk eggs cheerful morning colors",
    color_palette: { primary: "#F57C00", accent: "#FFEE58" },
    vibe: "Breakfast bonanza",
    sort_order: 14,
  }),
  clientTemplate({
    slug: "pantry-power-sale",
    name: "Pantry Power Sale",
    name_mr: "पँट्री पॉवर ऑफर्स",
    description: "Big pantry stock-up sale across staples and oils.",
    title: "PANTRY POWER SALE",
    subtitle: "Fill your pantry, save your wallet.",
    mrTitle: "पँट्री पॉवर ऑफर्स",
    mrSubtitle: "पँट्री भरून ठेवा, खिशाला आराम.",
    category: "trending",
    tags: ["pantry", "staples"],
    badges: ["hot", "trending"],
    fallbackPrompt: "PANTRY POWER SALE pantry staples grocery flyer, oils rice dal warm reds golds",
    color_palette: { primary: "#B71C1C", accent: "#FFC107" },
    vibe: "Pantry stock-up",
    sort_order: 15,
  }),
  clientTemplate({
    slug: "festive-savings-bonanza",
    name: "Festive Savings Bonanza",
    name_mr: "सणासुदीची बोनान्झा बचत",
    description: "Festival-season savings spectacular flyer.",
    title: "FESTIVE SAVINGS BONANZA",
    subtitle: "Celebrate big, save bigger.",
    mrTitle: "सणासुदीची बोनान्झा बचत",
    mrSubtitle: "सण साजरा करा, बचत वाढवा.",
    category: "festival",
    tags: ["festival", "festive", "bonanza"],
    badges: ["hot", "trending"],
    fallbackPrompt: "FESTIVE SAVINGS BONANZA indian festival grocery flyer, diyas lights gold maroon vibrant",
    color_palette: { primary: "#AD1457", accent: "#FFB300" },
    vibe: "Festive bonanza",
    sort_order: 16,
  }),
  clientTemplate({
    slug: "home-care-value-days",
    name: "Home Care Value Days",
    name_mr: "होम केअर व्हॅल्यू डेज",
    description: "Cleaning, laundry, home essentials value packs.",
    title: "HOME CARE VALUE DAYS",
    subtitle: "Keep home spotless for less.",
    mrTitle: "होम केअर व्हॅल्यू डेज",
    mrSubtitle: "स्वच्छ घर, कमी खर्चात.",
    category: "best-picks",
    tags: ["home-care", "cleaning"],
    badges: ["new"],
    fallbackPrompt: "HOME CARE VALUE DAYS home cleaning flyer, detergent floor cleaner bright blue green",
    color_palette: { primary: "#0288D1", accent: "#FDD835" },
    vibe: "Home care value",
    sort_order: 17,
  }),
  clientTemplate({
    slug: "daily-staples-super-sale-v2",
    name: "Daily Staples Super Sale (Edition 2)",
    name_mr: "दैनंदिन वस्तूंवर खास ऑफर्स — आवृत्ती २",
    description: "Refreshed daily staples flyer with new visual.",
    title: "DAILY STAPLES SUPER SALE",
    subtitle: "Everyday essentials, everyday savings.",
    mrTitle: "दैनंदिन वस्तूंवर खास ऑफर्स",
    mrSubtitle: "रोजची गरज, रोजची बचत.",
    category: "weekend-offer",
    tags: ["staples", "daily"],
    badges: ["new"],
    fallbackPrompt: "DAILY STAPLES SUPER SALE rice atta dal oil everyday grocery, warm earthy tones",
    color_palette: { primary: "#E65100", accent: "#FBC02D" },
    vibe: "Daily staples v2",
    sort_order: 18,
  }),
  clientTemplate({
    slug: "healthy-living-picks",
    name: "Healthy Living Picks",
    name_mr: "हेल्दी लिव्हिंग निवड",
    description: "Curated picks for a healthier lifestyle.",
    title: "HEALTHY LIVING PICKS",
    subtitle: "Wholesome choices, wallet-friendly.",
    mrTitle: "हेल्दी लिव्हिंग निवड",
    mrSubtitle: "आरोग्यदायी निवड, परवडणारी किंमत.",
    category: "best-picks",
    tags: ["health", "wellness", "organic"],
    badges: ["new"],
    fallbackPrompt: "HEALTHY LIVING PICKS organic health food flyer, leafy greens nuts fruits clean green palette",
    color_palette: { primary: "#33691E", accent: "#FDD835" },
    vibe: "Healthy picks",
    sort_order: 19,
  }),
  clientTemplate({
    slug: "weekend-big-basket-deals",
    name: "Weekend Big Basket Deals",
    name_mr: "वीकेंड बिग बास्केट ऑफर्स",
    description: "Weekend grocery basket savings spectacular.",
    title: "WEEKEND BIG BASKET DEALS",
    subtitle: "Fill the basket, empty the price.",
    mrTitle: "वीकेंड बिग बास्केट ऑफर्स",
    mrSubtitle: "बास्केट भरून बचत वाढवा.",
    category: "weekend-offer",
    tags: ["weekend", "basket", "trending"],
    badges: ["hot", "trending"],
    fallbackPrompt: "WEEKEND BIG BASKET DEALS shopping basket overflowing groceries flyer, red gold burst",
    color_palette: { primary: "#C62828", accent: "#FFB300" },
    vibe: "Weekend basket",
    sort_order: 20,
  }),
  clientTemplate({
    slug: "tiffin-treasure-deals",
    name: "Tiffin Treasure Deals",
    name_mr: "टिफिन ट्रेझर ऑफर्स",
    description: "Lunch-box essentials and tiffin-time grocery picks.",
    title: "TIFFIN TREASURE DEALS",
    subtitle: "Lunch-box favourites at treasure prices.",
    mrTitle: "टिफिन ट्रेझर ऑफर्स",
    mrSubtitle: "डब्यासाठीच्या आवडत्या वस्तू, खास किमतीत.",
    category: "best-picks",
    tags: ["tiffin", "lunch", "school"],
    badges: ["new"],
    fallbackPrompt: "TIFFIN TREASURE DEALS lunchbox tiffin grocery flyer, school office bright warm palette",
    color_palette: { primary: "#6A1B9A", accent: "#FFB300" },
    vibe: "Tiffin treasure",
    sort_order: 21,
  }),
]

const POLLINATIONS_EXTRA = POLLINATIONS_SEEDS.filter(
  (template) => !CLIENT_TEMPLATES.some((clientTemplate) => clientTemplate.slug === template.slug)
).map((template, index) => ({
  ...template,
  sort_order: CLIENT_TEMPLATES.length + index,
}))

export const FLYER_TEMPLATES: TemplateDefinition[] = [
  ...CLIENT_TEMPLATES,
  ...POLLINATIONS_EXTRA,
  // Mixed-size layouts ship last so the client-first ordering contract holds.
  ...MIXED_TEMPLATES.map((template, index) => ({
    ...template,
    sort_order: CLIENT_TEMPLATES.length + POLLINATIONS_EXTRA.length + index,
  })),
]

export const sampleTemplates: TemplateDefinition[] = FLYER_TEMPLATES

// Marathi browse-mode variants. Each is a *separate* template (slug `<group>-mr`)
// derived from its bilingual English client template: Marathi name/title/copy and a
// Marathi hero image from the `header-images-mr` / `templates/hero/mr/` storage.
function marathiVariant(en: TemplateDefinition, sort_order: number): TemplateDefinition {
  const groupKey = en.template_group_key ?? en.slug
  const mrCopy = en.defaultCopy.mr
  const fallback: Extract<HeroSource, { kind: "pollinations" }> =
    en.hero_source?.kind === "local" && en.hero_source.fallback ? en.hero_source.fallback : pollinationsSource(en.title ?? en.name)
  const source: HeroSource = { kind: "local", slug: `mr/${groupKey}`, fallback }

  const built = template(
    {
      slug: `${groupKey}-mr`,
      name: en.name_mr ?? en.name,
      name_mr: en.name_mr,
      description: mrCopy?.["hero.subheadline"] ?? en.description,
      title: mrCopy?.["hero.headline"] ?? en.title,
      subtitle: mrCopy?.["hero.subheadline"] ?? en.subtitle,
      product_slots: en.product_slots,
      grid_layout_type: en.grid_layout_type,
      category: en.category,
      tags: en.tags,
      badges: en.badges,
      hero_source: source,
      hero_image_url: resolveHeroUrl(source),
      color_palette: en.color_palette,
      vibe: en.vibe,
      defaultCopy: en.defaultCopy,
      supportedLanguages: ["en", "mr"],
      language: "mr",
      language_label: "मराठी",
      template_group_key: groupKey,
    },
    sort_order
  )

  return built
}

export const MARATHI_TEMPLATES: TemplateDefinition[] = CLIENT_TEMPLATES.map((en, index) => marathiVariant(en, 1000 + index))

function normalizeCategory(value: unknown): TemplateCategory {
  const categories: TemplateCategory[] = ["festival", "seasonal", "weekend-offer", "combo-offer", "limited-time", "trending", "best-picks", "new", "general"]
  return categories.includes(value as TemplateCategory) ? (value as TemplateCategory) : "general"
}

function normalizeSupportedLanguages(value: unknown, defaultCopy: TemplateDefinition["defaultCopy"]): Lang[] {
  const parsed = Array.isArray(value) ? value.filter((item): item is Lang => item === "en" || item === "hi" || item === "mr") : []
  const languages: Lang[] = parsed.length ? parsed : defaultCopy.hi ? ["en", "hi"] : defaultCopy.mr ? ["en", "mr"] : ["en"]
  return languages.includes("en") ? languages : (["en", ...languages] as Lang[])
}

function normalizeDefaultCopy(
  template: Partial<TemplateDefinition> & Record<string, unknown>,
  fallback: Pick<TemplateDefinition, "name" | "description" | "title" | "subtitle">
): TemplateDefinition["defaultCopy"] {
  const raw = template.defaultCopy
  const hasCopy = raw && typeof raw === "object" && !Array.isArray(raw)
  const defaultCopy = hasCopy ? (raw as TemplateDefinition["defaultCopy"]) : undefined
  return createDefaultCopy({ ...fallback, defaultCopy })
}

function normalizeAiTemplate(template: Partial<TemplateDefinition> & Record<string, unknown>, index: number): TemplateDefinition | null {
  if (!template.slug || !template.name || !template.hero_image_url) return null

  const taxonomy = getTemplateTaxonomy(String(template.template_group_key ?? template.slug))
  const primary = typeof template.primary_color === "string" ? template.primary_color : template.color_palette?.primary
  const accent = typeof template.accent_color === "string" ? template.accent_color : template.color_palette?.accent

  const normalized = {
    slug: String(template.slug),
    name: String(template.name),
    name_mr: typeof template.name_mr === "string" ? template.name_mr : undefined,
    description: String(template.description || "AI-generated supermarket flyer template."),
    description_mr: typeof template.description_mr === "string" ? template.description_mr : undefined,
    title: typeof template.title === "string" ? template.title : String(template.name).toUpperCase(),
    subtitle: typeof template.subtitle === "string" ? template.subtitle : "Custom offers generated for this theme.",
    preview_image_url: String(template.hero_image_url),
    hero_image_url: String(template.hero_image_url),
    campaign_type: typeof template.campaign_type === "string" ? template.campaign_type : taxonomy?.campaign_type,
    campaign_label: typeof template.campaign_label === "string" ? template.campaign_label : taxonomy?.campaign_label,
    primary_product_category: typeof template.primary_product_category === "string" ? template.primary_product_category : taxonomy?.primary_product_category,
    product_categories: Array.isArray(template.product_categories) ? template.product_categories.map(String) : taxonomy?.product_categories ?? [],
    occasion_key: typeof template.occasion_key === "string" ? template.occasion_key : taxonomy?.occasion_key,
    occasion_label: typeof template.occasion_label === "string" ? template.occasion_label : taxonomy?.occasion_label,
    category: normalizeCategory(template.category),
    tags: Array.isArray(template.tags) ? template.tags.map(String) : ["ai"],
    product_slots: Number(template.product_slots || 6),
    supports_grid_edit: true,
    is_pro: false,
    badges: Array.isArray(template.badges) ? template.badges.map(String) : ["new"],
    sort_order: -1000 - index,
    vibe: typeof template.vibe === "string" ? template.vibe : "AI generated",
    color_palette: {
      primary: primary || "#7C3AED",
      accent: accent || "#F472B6",
    },
    language: (template.language === "mr" || template.language === "hi" ? template.language : "en") as Lang,
    language_label: typeof template.language_label === "string" ? template.language_label : template.language === "mr" ? "मराठी" : template.language === "hi" ? "हिन्दी" : "English",
    template_group_key: typeof template.template_group_key === "string" ? template.template_group_key : String(template.slug).replace(/-mr$/, ""),
    is_ai: true,
  }
  const defaultCopy = normalizeDefaultCopy(template, normalized)
  const templateStyleJson = typeof template.style_json === "object" && template.style_json ? (template.style_json as Record<string, unknown>) : undefined
  const style = normalizeTemplatePalette(
    typeof template.style === "object" && template.style ? (template.style as Partial<TemplateStyle>) : templateStyleJson
  )
  const hero_mode = (template.hero_mode === "editable_overlay" || template.hero_mode === "designed_image" ? template.hero_mode : "designed_image") as HeroRenderMode
  const show_logo_placeholder = typeof template.show_logo_placeholder === "boolean" ? template.show_logo_placeholder : true
  const show_headline_overlay = typeof template.show_headline_overlay === "boolean" ? template.show_headline_overlay : hero_mode === "editable_overlay"
  const show_subheadline_overlay = typeof template.show_subheadline_overlay === "boolean" ? template.show_subheadline_overlay : hero_mode === "editable_overlay"
  const show_date_badge = typeof template.show_date_badge === "boolean" ? template.show_date_badge : hero_mode === "editable_overlay"

  return {
    ...normalized,
    style,
    style_json: templateStyleJson ?? style,
    hero_mode,
    show_logo_placeholder,
    show_headline_overlay,
    show_subheadline_overlay,
    show_date_badge,
    defaultCopy,
    supportedLanguages: normalizeSupportedLanguages(template.supportedLanguages, defaultCopy),
    defaultZones: createDefaultZones({ ...normalized, defaultCopy, style, hero_mode, show_logo_placeholder, show_headline_overlay, show_subheadline_overlay, show_date_badge }),
  }
}

export function getAiTemplates(): TemplateDefinition[] {
  if (typeof window === "undefined") return []

  try {
    const raw = localStorage.getItem(AI_TEMPLATES_KEY)
    const parsed = raw ? (JSON.parse(raw) as Array<Partial<TemplateDefinition> & Record<string, unknown>>) : []
    return Array.isArray(parsed) ? parsed.map(normalizeAiTemplate).filter((item): item is TemplateDefinition => Boolean(item)) : []
  } catch {
    return []
  }
}

export function getAllTemplates(): TemplateDefinition[] {
  return [...getAiTemplates(), ...sampleTemplates]
}

function nonEmptyString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value : undefined
}

const PRIVATE_TEMPLATE_IMAGE_HINTS = ["owner", "owners", "private", "store", "stores", "upload", "uploads", "user", "users"]
const TEMPLATE_LONG_CACHE_PUBLIC_BUCKETS = new Set(["template-previews"])
const TEMPLATE_DISPLAY_PUBLIC_BUCKETS = new Set([
  "header-images",
  "header-images-en",
  "header-images-hi",
  "header-images-mr",
  "template-previews",
])

function parseTemplateUrl(url: string): URL | null {
  try {
    if (url.startsWith("/")) return new URL(url, "http://localhost")
    return new URL(url)
  } catch {
    return null
  }
}

function storageBucketAndPath(url: string): { bucket: string; path: string; mode: "public" | "sign" | "authenticated" } | null {
  const parsed = parseTemplateUrl(url)
  if (!parsed) return null
  const match = parsed.pathname.match(/\/storage\/v1\/object\/(public|sign|authenticated)\/([^/]+)\/?(.*)$/)
  if (!match) return null
  return {
    mode: match[1] as "public" | "sign" | "authenticated",
    bucket: decodeURIComponent(match[2] ?? "").toLowerCase(),
    path: decodeURIComponent(match[3] ?? ""),
  }
}

function hasPrivateTemplateImageHint(value: string) {
  const lower = value.toLowerCase()
  return PRIVATE_TEMPLATE_IMAGE_HINTS.some((hint) => lower.split(/[/?#._-]+/).includes(hint) || lower.includes(`/${hint}/`))
}

function isVersionedTemplatePreviewPath(path: string) {
  return /-[a-f0-9]{8,}\.(?:avif|webp|png|jpe?g)$/i.test(path)
}

function readCachedSupabaseTemplateRow(templateSlug: string): Record<string, unknown> | null {
  if (typeof window === "undefined") return null
  try {
    const raw = window.localStorage.getItem(SUPABASE_TEMPLATES_CACHE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    if (!Array.isArray(parsed)) return null
    const row = parsed.find((item) => item && typeof item === "object" && item.slug === templateSlug) as Record<string, unknown> | undefined
    if (!row || row.is_active === false || row.is_published === false) return null
    return row
  } catch {
    return null
  }
}

export function readCachedSupabaseTemplatePreviewUrl(templateSlug: string): string | null {
  const row = readCachedSupabaseTemplateRow(templateSlug)
  if (!row) return null
  return nonEmptyString(row.preview_image_url) ?? nonEmptyString(row.hero_image_url) ?? null
}

export function readCachedSupabaseTemplateHeroUrl(templateSlug: string): string | null {
  const row = readCachedSupabaseTemplateRow(templateSlug)
  if (!row) return null
  return nonEmptyString(row.hero_image_url) ?? nonEmptyString(row.preview_image_url) ?? null
}

function stringArray(value: unknown): string[] | undefined {
  return Array.isArray(value) ? value.map(String).filter(Boolean) : undefined
}

function hasMarathiTemplateFields(row: Record<string, unknown>) {
  return Boolean(
    nonEmptyString(row.name_mr) ||
      nonEmptyString(row.description_mr) ||
      nonEmptyString(row.title_mr) ||
      nonEmptyString(row.subtitle_mr) ||
      nonEmptyString(row.hero_image_url_mr) ||
      nonEmptyString(row.preview_image_url_mr)
  )
}

function marathiSupabaseVariantRow(row: Record<string, unknown>): Record<string, unknown> | null {
  const slug = nonEmptyString(row.slug)
  if (!slug || row.language === "mr" || slug.endsWith("-mr") || !hasMarathiTemplateFields(row)) return null

  const groupKey = (nonEmptyString(row.template_group_key) ?? slug).replace(/-mr$/, "")
  const heroMr = nonEmptyString(row.hero_image_url_mr)
  const previewMr = nonEmptyString(row.preview_image_url_mr)
  const nameMr = nonEmptyString(row.name_mr)
  const descriptionMr = nonEmptyString(row.description_mr)

  return {
    ...row,
    slug: `${groupKey}-mr`,
    name: nameMr ?? row.name,
    description: descriptionMr ?? row.description,
    title: nonEmptyString(row.title_mr) ?? nameMr ?? row.title,
    subtitle: nonEmptyString(row.subtitle_mr) ?? descriptionMr ?? row.subtitle,
    hero_image_url: heroMr ?? row.hero_image_url,
    preview_image_url: previewMr ?? heroMr ?? row.preview_image_url,
    language: "mr",
    language_label: nonEmptyString(row.language_label_mr) ?? "Marathi",
    template_group_key: groupKey,
  }
}

/**
 * Build a TemplateDefinition from a Supabase `templates` row. Supabase values win;
 * an optional local `base` (matched by slug) supplies anything the row omits
 * (product slots, palette, default copy, hero fallback, etc.).
 *
 * Card image preference is preview_image_url -> hero_image_url -> local base.
 */
export function normalizeSupabaseTemplate(row: Record<string, unknown>, base?: TemplateDefinition): TemplateDefinition | null {
  const slug = nonEmptyString(row.slug)
  if (!slug) return null

  // Image source order: DB hero -> DB preview -> launch/local fallback -> slug convention
  // (header-images/<slug>.png). Supabase row URLs are the source of truth; older
  // static launch overrides stay as fallback only when the row does not carry an image.
  const imageOverride = templateImageOverride(slug)
  const slugUrl = supabaseSlugHeroUrl(slug) ?? undefined
  const rowHeroUrl = nonEmptyString(row.hero_image_url)
  const rowPreviewUrl = nonEmptyString(row.preview_image_url)
  const heroUrl = rowHeroUrl ?? rowPreviewUrl ?? imageOverride ?? base?.hero_image_url ?? slugUrl
  if (!heroUrl) return null
  const previewUrl = rowPreviewUrl ?? rowHeroUrl ?? imageOverride ?? base?.preview_image_url ?? slugUrl ?? heroUrl

  const forcedMarathiArtwork = hasKnownMarathiArtworkSlug(slug)
  const language: Lang = forcedMarathiArtwork ? "mr" : row.language === "mr" || row.language === "hi" ? row.language : base?.language ?? "en"
  const name = nonEmptyString(row.name) ?? base?.name ?? slug
  const description = nonEmptyString(row.description) ?? base?.description ?? ""
  const title = nonEmptyString(row.title) ?? base?.title ?? name.toUpperCase()
  const subtitle = nonEmptyString(row.subtitle) ?? base?.subtitle ?? description
  const product_slots = Number(row.product_slots ?? base?.product_slots ?? 6) || 6
  const grid_layout_type = (nonEmptyString(row.grid_layout_type) as ProductGridLayoutType | undefined) ?? base?.grid_layout_type
  const category = normalizeCategory(row.category ?? base?.category)
  const tags = Array.isArray(row.tags) ? row.tags.map(String) : base?.tags ?? []
  const badges = Array.isArray(row.badges) ? row.badges.map(String) : base?.badges ?? []

  const styleSource = typeof row.style_json === "object" && row.style_json ? (row.style_json as Record<string, unknown>) : undefined
  const style = normalizeTemplatePalette(styleSource ?? base?.style)
  const color_palette = base?.color_palette ?? { primary: style.primary_color, accent: style.accent_color }

  const defaultCopyRaw =
    typeof row.default_copy === "object" && row.default_copy && !Array.isArray(row.default_copy)
      ? (row.default_copy as TemplateDefinition["defaultCopy"])
      : base?.defaultCopy
  const defaultCopy = createDefaultCopy({ name, description, title, subtitle, defaultCopy: defaultCopyRaw })

  const hero_mode = ((row.hero_mode === "editable_overlay" || row.hero_mode === "designed_image" ? row.hero_mode : base?.hero_mode) ?? "designed_image") as HeroRenderMode
  const show_logo_placeholder = typeof row.show_logo_placeholder === "boolean" ? row.show_logo_placeholder : (base?.show_logo_placeholder ?? true)
  const show_headline_overlay = typeof row.show_headline_overlay === "boolean" ? row.show_headline_overlay : (base?.show_headline_overlay ?? hero_mode === "editable_overlay")
  const show_subheadline_overlay = typeof row.show_subheadline_overlay === "boolean" ? row.show_subheadline_overlay : (base?.show_subheadline_overlay ?? hero_mode === "editable_overlay")
  const show_date_badge = typeof row.show_date_badge === "boolean" ? row.show_date_badge : (base?.show_date_badge ?? hero_mode === "editable_overlay")

  const supportedLanguages = forcedMarathiArtwork
    ? (["mr"] as Lang[])
    : normalizeSupportedLanguages(row.supported_languages ?? row.supportedLanguages ?? base?.supportedLanguages, defaultCopy)
  const templateLanguages = hasMarathiTemplateFields(row) && !supportedLanguages.includes("mr")
    ? ([...supportedLanguages, "mr"] as Lang[])
    : supportedLanguages
  const language_label = forcedMarathiArtwork
    ? "Marathi"
    : nonEmptyString(row.language_label) ?? base?.language_label ?? (language === "mr" ? "मराठी" : language === "hi" ? "हिन्दी" : "English")
  const template_group_key = nonEmptyString(row.template_group_key) ?? base?.template_group_key ?? slug.replace(/-mr$/, "")
  const taxonomy = getTemplateTaxonomy(template_group_key) ?? getTemplateTaxonomy(slug)
  const campaign_type = nonEmptyString(row.campaign_type) ?? base?.campaign_type ?? taxonomy?.campaign_type
  const campaign_label = nonEmptyString(row.campaign_label) ?? base?.campaign_label ?? taxonomy?.campaign_label
  const primary_product_category = nonEmptyString(row.primary_product_category) ?? base?.primary_product_category ?? taxonomy?.primary_product_category
  const product_categories = stringArray(row.product_categories) ?? base?.product_categories ?? taxonomy?.product_categories ?? []
  const occasion_key = nonEmptyString(row.occasion_key) ?? base?.occasion_key ?? taxonomy?.occasion_key
  const occasion_label = nonEmptyString(row.occasion_label) ?? base?.occasion_label ?? taxonomy?.occasion_label

  const defaultZones = createDefaultZones({
    slug,
    name,
    description,
    title,
    subtitle,
    hero_image_url: heroUrl,
    product_slots,
    grid_layout_type,
    color_palette,
    style,
    hero_mode,
    show_logo_placeholder,
    show_headline_overlay,
    show_subheadline_overlay,
    show_date_badge,
    defaultCopy,
  })

  return {
    slug,
    name,
    name_mr: nonEmptyString(row.name_mr) ?? base?.name_mr,
    description,
    description_mr: nonEmptyString(row.description_mr) ?? base?.description_mr,
    title,
    subtitle,
    preview_image_url: previewUrl,
    hero_image_url: heroUrl,
    campaign_type,
    campaign_label,
    primary_product_category,
    product_categories,
    occasion_key,
    occasion_label,
    category,
    tags,
    product_slots,
    grid_layout_type,
    supports_grid_edit: base?.supports_grid_edit ?? true,
    is_pro: typeof row.is_pro === "boolean" ? row.is_pro : base?.is_pro ?? false,
    badges,
    sort_order: Number(row.sort_order ?? base?.sort_order ?? 0) || 0,
    created_at: nonEmptyString(row.created_at) ?? base?.created_at,
    updated_at: nonEmptyString(row.updated_at) ?? base?.updated_at,
    vibe: base?.vibe ?? "",
    color_palette,
    style,
    style_json: styleSource ?? base?.style_json ?? style,
    hero_mode,
    show_logo_placeholder,
    show_headline_overlay,
    show_subheadline_overlay,
    show_date_badge,
    defaultCopy,
    supportedLanguages: templateLanguages,
    language,
    language_label,
    template_group_key,
    // Keep local hero_source when present; Supabase-only rows get a generated final
    // fallback so a broken object URL does not collapse the editor to a gradient.
    hero_source: base?.hero_source ?? pollinationsSource(`${name} ${description || "supermarket flyer offer"}`),
    defaultZones,
    is_supabase: true,
  }
}

function readSupabaseTemplateRows(): Array<Record<string, unknown>> {
  if (typeof window === "undefined") return []
  try {
    const raw = localStorage.getItem(SUPABASE_TEMPLATES_CACHE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? (parsed as Array<Record<string, unknown>>) : []
  } catch {
    return []
  }
}

function isPublishedTemplateRow(row: Record<string, unknown>): boolean {
  if (row.is_active === false) return false
  if (row.is_published === false) return false
  return true
}

/** Normalized Supabase templates from the localStorage cache (empty if none/unavailable). */
export function getSupabaseTemplates(): TemplateDefinition[] {
  const rows = readSupabaseTemplateRows()
  if (!rows.length) return []
  const localBySlug = new Map<string, TemplateDefinition>([...sampleTemplates, ...MARATHI_TEMPLATES].map((t) => [t.slug, t]))
  const templates = new Map<string, TemplateDefinition>()

  rows.filter(isPublishedTemplateRow).forEach((row) => {
    const slug = String(row.slug)
    const template = normalizeSupabaseTemplate(row, localBySlug.get(slug))
    if (template) templates.set(template.slug, template)

    const marathiRow = marathiSupabaseVariantRow(row)
    if (marathiRow) {
      const marathiSlug = String(marathiRow.slug)
      const marathiTemplate = normalizeSupabaseTemplate(marathiRow, localBySlug.get(marathiSlug))
      if (marathiTemplate) templates.set(marathiTemplate.slug, marathiTemplate)
    }
  })

  return Array.from(templates.values())
}

/**
 * Whether a card image source is known-good to show to a customer:
 * - a local hero PNG path (`/templates/hero/...`) we ship and know exists, or
 * - a remote http(s) URL that is NOT a Pollinations generation URL.
 * Pollinations URLs are excluded because they frequently fail to load → blank cards.
 */
export function isSafeTemplatePreviewImageUrl(url: string | undefined | null): boolean {
  if (!url || url.includes("image.pollinations.ai")) return false

  if (url.startsWith("/templates/hero/") || url.startsWith("/templates/previews/")) return true
  if (url.startsWith("/") && !url.startsWith("//")) return false

  const storage = storageBucketAndPath(url)
  if (storage) {
    if (storage.mode !== "public") return false
    if (!TEMPLATE_DISPLAY_PUBLIC_BUCKETS.has(storage.bucket)) return false
    return !hasPrivateTemplateImageHint(storage.bucket) && !hasPrivateTemplateImageHint(storage.path)
  }

  const parsed = parseTemplateUrl(url)
  if (!parsed || !/^https?:$/i.test(parsed.protocol)) return false
  if (["token", "signature", "expires"].some((param) => parsed.searchParams.has(param))) return false
  return !hasPrivateTemplateImageHint(parsed.pathname)
}

export function isLongCacheSafeTemplatePreviewUrl(url: string | undefined | null): boolean {
  if (!isSafeTemplatePreviewImageUrl(url)) return false
  const normalized = url ?? ""
  if (normalized.startsWith("/templates/previews/")) return isVersionedTemplatePreviewPath(normalized)
  if (normalized.startsWith("/templates/hero/")) return false

  const storage = storageBucketAndPath(normalized)
  return Boolean(
    storage &&
      storage.mode === "public" &&
      TEMPLATE_LONG_CACHE_PUBLIC_BUCKETS.has(storage.bucket) &&
      isVersionedTemplatePreviewPath(storage.path)
  )
}

export function isKnownGoodCardImage(url: string | undefined | null): boolean {
  return isSafeTemplatePreviewImageUrl(url)
}

/** Ordered image sources for the customer template browser. */
export function getCustomerCardImageCandidates(template: TemplateDefinition): string[] {
  const slugHero = template.is_supabase ? supabaseSlugHeroUrl(template.slug) : null
  const rowImageCandidates = [template.preview_image_url, template.hero_image_url].filter((url) => {
    if (!url) return false
    return !(template.is_supabase && slugHero && url.startsWith("/templates/hero/"))
  })
  const localHero =
    template.hero_source?.kind === "local"
      ? localHeroPath(template.hero_source.slug, template.language ?? "en")
      : null
  const groupKey = template.template_group_key ?? template.slug.replace(/-mr$/, "")
  const englishHeroFallback = template.language === "mr" ? localHeroPath(groupKey, "en") : null

  return [
    ...rowImageCandidates,
    slugHero,
    template.preview_image_url,
    template.hero_image_url,
    localHero,
    englishHeroFallback,
  ].filter((url, index, all): url is string => Boolean(url) && isKnownGoodCardImage(url) && all.indexOf(url) === index)
}

/** Card image source for the customer template browser. */
export function resolveCustomerCardImage(template: TemplateDefinition): string | null {
  return getCustomerCardImageCandidates(template)[0] ?? null
}

// Editor catalog: every slug must resolve (existing flyers + deep links), so Supabase
// rows override local by slug, Supabase-only slugs are appended, and local stays as a
// fallback. Used by getTemplateBySlug, NOT the customer browse list.
export function getBrowseCatalog(): TemplateDefinition[] {
  const supabase = getSupabaseTemplates()
  const local = [...sampleTemplates, ...MARATHI_TEMPLATES]
  if (!supabase.length) return [...getAiTemplates(), ...local]

  const supabaseBySlug = new Map(supabase.map((t) => [t.slug, t]))
  const mergedLocal = local.map((t) => supabaseBySlug.get(t.slug) ?? t)
  const localSlugs = new Set(local.map((t) => t.slug))
  const supabaseOnly = supabase.filter((t) => !localSlugs.has(t.slug))
  return [...getAiTemplates(), ...supabaseOnly, ...mergedLocal]
}

export type TemplateLanguageFilter = Lang | "all"

type TemplateVisibilityHiddenReason =
  | "not-published"
  | "no-valid-image-url"
  | "language-filter"
  | "category-filter"
  | "campaign-filter"
  | "product-category-filter"
  | "quick-filter"
  | "search-filter"

export interface TemplateVisibilityDiagnostics {
  source: "supabase" | "local"
  totalTemplatesFetched: number
  shownTemplatesCount: number
  hiddenTemplatesCount: number
  hiddenTemplates: Array<{
    slug: string
    name?: string
    reason: TemplateVisibilityHiddenReason
  }>
}

function getTemplateFilterHiddenReason(
  template: TemplateDefinition,
  options: {
    language: TemplateLanguageFilter
    category?: string
    campaignType?: string
    productCategory?: string
    quickFilter?: QuickTemplateFilter | string
    query: string
  }
): TemplateVisibilityHiddenReason | null {
  const templateLanguage = template.language ?? "en"
  if (options.language !== "all" && templateLanguage !== options.language) return "language-filter"
  if (options.category && options.category !== "all" && template.category !== options.category && !template.tags.includes(options.category)) return "category-filter"
  if (options.campaignType && template.campaign_type !== options.campaignType) return "campaign-filter"
  if (
    options.productCategory &&
    template.primary_product_category !== options.productCategory &&
    !(template.product_categories ?? []).includes(options.productCategory)
  ) {
    return "product-category-filter"
  }
  if (options.quickFilter && !template.badges.includes(options.quickFilter) && !template.tags.includes(options.quickFilter)) return "quick-filter"

  if (options.query) {
    const haystack = [
      template.name,
      template.description,
      template.tags.join(" "),
      template.campaign_label ?? "",
      template.campaign_type ?? "",
      template.primary_product_category ?? "",
      (template.product_categories ?? []).join(" "),
      template.occasion_label ?? "",
      template.language_label ?? "",
    ]
      .join(" ")
      .toLowerCase()
    if (!haystack.includes(options.query)) return "search-filter"
  }

  return null
}

export function getTemplateVisibilityDiagnostics(
  options: {
    language?: TemplateLanguageFilter
    category?: string
    campaignType?: string
    productCategory?: string
    quickFilter?: QuickTemplateFilter | string
    search?: string
    dynamic?: boolean
  } = {}
): TemplateVisibilityDiagnostics {
  const { language = "en", category, campaignType, productCategory, quickFilter, search, dynamic = true } = options
  const query = search?.trim().toLowerCase() ?? ""
  const rows = dynamic ? readSupabaseTemplateRows() : []
  const localBySlug = new Map<string, TemplateDefinition>([...sampleTemplates, ...MARATHI_TEMPLATES].map((t) => [t.slug, t]))
  const hiddenTemplates: TemplateVisibilityDiagnostics["hiddenTemplates"] = []
  let shownTemplatesCount = 0

  if (rows.length) {
    for (const row of rows) {
      const slug = nonEmptyString(row.slug) ?? "unknown-template"
      const name = nonEmptyString(row.name)
      if (!isPublishedTemplateRow(row)) {
        hiddenTemplates.push({ slug, name, reason: "not-published" })
        continue
      }

      const template = normalizeSupabaseTemplate(row, localBySlug.get(slug))
      if (!template || !resolveCustomerCardImage(template)) {
        hiddenTemplates.push({ slug, name, reason: "no-valid-image-url" })
        continue
      }

      const filterReason = getTemplateFilterHiddenReason(template, { language, category, campaignType, productCategory, quickFilter, query })
      if (filterReason) {
        hiddenTemplates.push({ slug, name: template.name, reason: filterReason })
        continue
      }

      shownTemplatesCount += 1
    }

    return {
      source: "supabase",
      totalTemplatesFetched: rows.length,
      shownTemplatesCount,
      hiddenTemplatesCount: hiddenTemplates.length,
      hiddenTemplates,
    }
  }

  const localSource = [...(dynamic ? getAiTemplates() : []), ...sampleTemplates, ...MARATHI_TEMPLATES]
  for (const template of localSource) {
    if (!resolveCustomerCardImage(template)) {
      hiddenTemplates.push({ slug: template.slug, name: template.name, reason: "no-valid-image-url" })
      continue
    }

    const filterReason = getTemplateFilterHiddenReason(template, { language, category, campaignType, productCategory, quickFilter, query })
    if (filterReason) {
      hiddenTemplates.push({ slug: template.slug, name: template.name, reason: filterReason })
      continue
    }

    shownTemplatesCount += 1
  }

  return {
    source: "local",
    totalTemplatesFetched: localSource.length,
    shownTemplatesCount,
    hiddenTemplatesCount: hiddenTemplates.length,
    hiddenTemplates,
  }
}

/**
 * Customer Templates-page list.
 *
 * - Merges Supabase templates with the local catalog. Supabase rows override local
 *   by slug.
 * - Always drop cards without a known-good image (no blank cards).
 * - `dynamic` gates all localStorage reads (Supabase cache + AI templates). Pass `false`
 *   for the server render and the first client render so they match (no hydration mismatch);
 *   flip to `true` after mount.
 */
export function getTemplates(
  options: {
    language?: TemplateLanguageFilter
    category?: string
    campaignType?: string
    productCategory?: string
    quickFilter?: QuickTemplateFilter | string
    search?: string
    dynamic?: boolean
  } = {}
): TemplateDefinition[] {
  const { language = "en", category, campaignType, productCategory, quickFilter, search, dynamic = true } = options
  const query = search?.trim().toLowerCase() ?? ""

  const supabase = dynamic ? getSupabaseTemplates() : []
  const usableSupabase = supabase.filter((template) => resolveCustomerCardImage(template))
  const aiTemplates = dynamic ? getAiTemplates() : []
  const localTemplates = [...sampleTemplates, ...MARATHI_TEMPLATES]

  let source: TemplateDefinition[]
  if (usableSupabase.length) {
    const supabaseBySlug = new Map(usableSupabase.map((t) => [t.slug, t]))
    const mergedLocal = localTemplates.map((t) => supabaseBySlug.get(t.slug) ?? t)
    const localSlugs = new Set(localTemplates.map((t) => t.slug))
    const supabaseOnly = usableSupabase.filter((t) => !localSlugs.has(t.slug))
    source = [...aiTemplates, ...supabaseOnly, ...mergedLocal]
  } else {
    source = [...aiTemplates, ...localTemplates]
  }

  const sourceOrder = new Map(source.map((template, index) => [template.slug, index]))

  return source.filter((template) => {
    if (!resolveCustomerCardImage(template)) return false
    const templateLanguage = template.language ?? "en"
    const matchesLanguage = language === "all" || templateLanguage === language
    const matchesCategory = !category || category === "all" || template.category === category || template.tags.includes(category)
    const matchesCampaign = !campaignType || template.campaign_type === campaignType
    const matchesProduct =
      !productCategory ||
      template.primary_product_category === productCategory ||
      (template.product_categories ?? []).includes(productCategory)
    const matchesQuick = !quickFilter || template.badges.includes(quickFilter) || template.tags.includes(quickFilter)
    const haystack = [
      template.name,
      template.description,
      template.tags.join(" "),
      template.campaign_label ?? "",
      template.campaign_type ?? "",
      template.primary_product_category ?? "",
      (template.product_categories ?? []).join(" "),
      template.occasion_label ?? "",
      template.language_label ?? "",
    ]
      .join(" ")
      .toLowerCase()
    const matchesSearch = !query || haystack.includes(query)
    return matchesLanguage && matchesCategory && matchesCampaign && matchesProduct && matchesQuick && matchesSearch
  }).sort((a, b) => a.sort_order - b.sort_order || (sourceOrder.get(a.slug) ?? 0) - (sourceOrder.get(b.slug) ?? 0))
}

export function getTemplateBySlug(slug: string): TemplateDefinition | undefined {
  return getBrowseCatalog().find((template) => template.slug === slug)
}
