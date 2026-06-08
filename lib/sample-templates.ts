import type { FlyerZones, Lang, TemplateCategory, TemplateCopyBlock, TemplateDefinition } from "@/lib/types"

export const AI_TEMPLATES_KEY = "ai_templates"

export function heroImage(prompt: string): string {
  const seed = Array.from(prompt).reduce((hash, character) => ((hash << 5) - hash + character.charCodeAt(0)) | 0, 0)
  const encoded = encodeURIComponent(`${prompt}, cinematic supermarket flyer banner, vibrant, photo-realistic, professional advertising`)
  return `https://image.pollinations.ai/prompt/${encoded}?width=1200&height=600&nologo=true&seed=${Math.abs(seed) % 1_000_000}`
}

type TemplateInput = Omit<
  TemplateDefinition,
  "preview_image_url" | "supports_grid_edit" | "is_pro" | "sort_order" | "defaultZones" | "defaultCopy" | "supportedLanguages"
> &
  Partial<Pick<TemplateDefinition, "defaultCopy" | "supportedLanguages">>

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
  defaultCopy?: TemplateDefinition["defaultCopy"]
}): FlyerZones {
  const copy = createDefaultCopy(input)

  return {
    language: "en",
    copyOverrides: {},
    templateSlug: input.slug,
    hero: {
      backgroundImage: input.hero_image_url,
      headline: copy.en["hero.headline"],
      subheadline: copy.en["hero.subheadline"],
      offerDate: copy.en["hero.offerDate"],
      logoVisible: true,
      dateBadgeVisible: true,
      dateBadgeColor: input.color_palette.accent,
      overlayDarkness: 0.28,
      textColor: "#ffffff",
      textSize: "large",
      textAlign: "left",
    },
      productGrid: {
        columns: gridColumns(input.product_slots),
        productCount: input.product_slots,
      cardStyle: "boxed",
      priceBadgeStyle: "red-left",
      priceBadgeColor: "#ED1648",
      priceBadgeSize: 0,
      productAreaBackground: "#fff7d6",
      cardBackground: "#ffffff",
      cardSpacing: 6,
      cardRadius: 4,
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
      backgroundColor: "#064E3B",
      textColor: "#ffffff",
      customTermsText: copy.en["footer.termsText"],
    },
  }
}

function template(input: TemplateInput, sort_order: number): TemplateDefinition {
  const defaultCopy = createDefaultCopy(input)

  return {
    ...input,
    defaultCopy,
    supportedLanguages: input.supportedLanguages ?? ["en"],
    preview_image_url: input.hero_image_url,
    supports_grid_edit: true,
    is_pro: false,
    sort_order,
    defaultZones: createDefaultZones({ ...input, defaultCopy }),
  }
}

export const sampleTemplates: TemplateDefinition[] = [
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
      hero_image_url: heroImage("WEEKEND BIG DEALS bold typography, red gold burst, fireworks, sale banner"),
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
      hero_image_url: heroImage("FESTIVAL MEGA SALE diwali diya lights, gold maroon, indian celebration, fireworks burst"),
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
      hero_image_url: heroImage("MONSOON MEGA SAVINGS green typography, umbrella, shopping cart with groceries, rainy day, vibrant green"),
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
      hero_image_url: heroImage("STOCK UP FOR THE BIG MATCH cricket stadium lights, trophy, snacks bottles ball, gold red"),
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
      hero_image_url: heroImage("SNACK UP CHILL OUT CHEER LOUD football stadium TV snacks beverages party"),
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
      hero_image_url: heroImage("MEGA SCHOOL ESSENTIALS DROP backpacks notebooks pencils tiffin box, colorful purple blue gradient"),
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
      hero_image_url: heroImage("FRESH TODAY vibrant green fruits vegetables farmers market, sun rays, today only badge"),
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
      hero_image_url: heroImage("WEEKLY ESSENTIALS clean white background, grocery basket overhead view, minimalist"),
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
      hero_image_url: heroImage("FISH SO FRESH fish market display fresh seafood salmon prawns, ice bed, navy blue"),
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
      hero_image_url: heroImage("COMBO PACK three products bundled with plus signs, orange gradient burst, save badge"),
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
      hero_image_url: heroImage("DEAL OF THE WEEK single hero product spotlight, dramatic lighting, premium feel"),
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
      hero_image_url: heroImage("DOUBLE THE DELIGHT HALF THE PRICE rice oil grocery bundle, red yellow burst"),
      color_palette: { primary: "#DC2626", accent: "#FEF08A" },
      vibe: "Half the price",
    },
    12
  ),
]

function normalizeCategory(value: unknown): TemplateCategory {
  const categories: TemplateCategory[] = ["festival", "weekend-offer", "combo-offer", "limited-time", "trending", "best-picks", "new", "general"]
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

  return {
    ...normalized,
    defaultCopy,
    supportedLanguages: normalizeSupportedLanguages(template.supportedLanguages, defaultCopy),
    defaultZones: createDefaultZones({ ...normalized, defaultCopy }),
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
