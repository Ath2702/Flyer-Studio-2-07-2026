import { pollinationsSource, resolveHeroPreviewUrl, resolveHeroUrl } from "@/lib/template-assets"
import { DEFAULT_PRICING_SETTINGS } from "@/lib/discount"
import { normalizeDateContainerSettings } from "@/lib/hero-date"
import { getTemplatePalette, normalizeTemplatePalette } from "@/lib/template-palette"
import type { FlyerZones, HeroRenderMode, HeroSource, Lang, TemplateCategory, TemplateCopyBlock, TemplateDefinition, TemplateStyle } from "@/lib/types"

export const AI_TEMPLATES_KEY = "ai_templates"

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

  return input.defaultCopy?.mr ? { en, mr: input.defaultCopy.mr } : { en }
}

export function createDefaultZones(input: {
  slug?: string
  name: string
  description: string
  title?: string
  subtitle?: string
  hero_image_url: string
  product_slots: number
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
        columns: gridColumns(input.product_slots),
        productCount: input.product_slots,
      cardStyle: "boxed",
      priceBadgeStyle: "standard_retail",
      priceBadgeColor: style.price_badge_color,
      discountBadgeBg: style.discount_badge_bg,
      gridBorderColor: style.grid_border_color,
      priceBadgeSize: 0,
      productAreaBackground: style.grid_bg,
      cardBackground: style.card_bg,
      cardSpacing: 6,
      cardRadius: 4,
      cardHeightScale: 1,
      imageScale: 1,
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
  const defaultCopy = createDefaultCopy(input)
  const style = normalizeTemplatePalette(input.style ?? input.style_json ?? getTemplatePalette(input.slug, input.hero_image_url))
  const hero_mode = input.hero_mode ?? "designed_image"
  const show_logo_placeholder = input.show_logo_placeholder ?? true
  const show_headline_overlay = input.show_headline_overlay ?? hero_mode === "editable_overlay"
  const show_subheadline_overlay = input.show_subheadline_overlay ?? hero_mode === "editable_overlay"
  const show_date_badge = input.show_date_badge ?? hero_mode === "editable_overlay"

  return {
    ...input,
    style,
    style_json: style,
    hero_mode,
    show_logo_placeholder,
    show_headline_overlay,
    show_subheadline_overlay,
    show_date_badge,
    defaultCopy,
    supportedLanguages: input.supportedLanguages ?? ["en"],
    preview_image_url: input.hero_source ? resolveHeroPreviewUrl(input.hero_source) : input.hero_image_url,
    supports_grid_edit: true,
    is_pro: false,
    sort_order,
    defaultZones: createDefaultZones({ ...input, defaultCopy, style, hero_mode, show_logo_placeholder, show_headline_overlay, show_subheadline_overlay, show_date_badge }),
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
]

export const FLYER_TEMPLATES: TemplateDefinition[] = [
  ...CLIENT_TEMPLATES,
  ...POLLINATIONS_SEEDS.filter((template) => !CLIENT_TEMPLATES.some((clientTemplate) => clientTemplate.slug === template.slug)).map((template, index) => ({
    ...template,
    sort_order: 9 + index,
  })),
]

export const sampleTemplates: TemplateDefinition[] = FLYER_TEMPLATES

function normalizeCategory(value: unknown): TemplateCategory {
  const categories: TemplateCategory[] = ["festival", "seasonal", "weekend-offer", "combo-offer", "limited-time", "trending", "best-picks", "new", "general"]
  return categories.includes(value as TemplateCategory) ? (value as TemplateCategory) : "general"
}

function normalizeSupportedLanguages(value: unknown, defaultCopy: TemplateDefinition["defaultCopy"]): Lang[] {
  const parsed = Array.isArray(value) ? value.filter((item): item is Lang => item === "en" || item === "mr") : []
  const languages: Lang[] = parsed.length ? parsed : defaultCopy.mr ? ["en", "mr"] : ["en"]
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
    is_ai: true,
  }
  const defaultCopy = normalizeDefaultCopy(template, normalized)
  const style = normalizeTemplatePalette(
    typeof template.style === "object" && template.style ? (template.style as Partial<TemplateStyle>) : typeof template.style_json === "object" && template.style_json ? (template.style_json as Partial<TemplateStyle>) : undefined
  )
  const hero_mode = (template.hero_mode === "editable_overlay" || template.hero_mode === "designed_image" ? template.hero_mode : "designed_image") as HeroRenderMode
  const show_logo_placeholder = typeof template.show_logo_placeholder === "boolean" ? template.show_logo_placeholder : true
  const show_headline_overlay = typeof template.show_headline_overlay === "boolean" ? template.show_headline_overlay : hero_mode === "editable_overlay"
  const show_subheadline_overlay = typeof template.show_subheadline_overlay === "boolean" ? template.show_subheadline_overlay : hero_mode === "editable_overlay"
  const show_date_badge = typeof template.show_date_badge === "boolean" ? template.show_date_badge : hero_mode === "editable_overlay"

  return {
    ...normalized,
    style,
    style_json: style,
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

export function getTemplateBySlug(slug: string): TemplateDefinition | undefined {
  return getAllTemplates().find((template) => template.slug === slug)
}
