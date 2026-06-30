import {
  contrastRatio,
  darken,
  ensureContrast,
  hexToRgb,
  hueOf,
  lighten,
  normalizeHex,
  relativeLuminance,
  saturationOf,
} from "@/lib/palette/contrast"
import { getTemplateBySlug } from "@/lib/sample-templates"
import { DEFAULT_RETAIL_PALETTE, getTemplatePalette, normalizeTemplatePalette } from "@/lib/template-palette"
import { getTemplateTaxonomy } from "@/lib/template-taxonomy"
import type { FlyerZones, TemplateDefinition, TemplateStyle } from "@/lib/types"

export interface ResolvedFlyerPalette {
  heroDominant: string
  heroBackground: string
  heroSecondary: string
  gridBackground: string
  gridGutter: string
  gridBorder: string
  footerBackground: string
  footerText: string
  footerAccent: string
  priceBadgeBackground: string
  priceBadgeText: string
  dateBadgeBackground: string
  dateBadgeText: string
  cardBackground: string
  productNameBackground?: string
  productNameTextColor: string
  cardBorder: string
  accent: string
}

export type FlyerSurfacePalette = ResolvedFlyerPalette

type PaletteFamily =
  | "red-sale"
  | "warm-grocery"
  | "hygiene"
  | "cleaning"
  | "monsoon"
  | "dairy"
  | "masala"
  | "snacks"
  | "fresh"
  | "generic"

type PaletteSeed = {
  primary?: string
  heroBackground?: string
  secondary?: string
  accent?: string
  price?: string
  priceText?: string
  gridBackground?: string
  gridGutter?: string
  gridBorder?: string
  footerBackground?: string
  footerText?: string
  footerAccent?: string
  dateBadgeBackground?: string
  dateBadgeText?: string
  cardBackground?: string
  productNameBackground?: string
  productNameTextColor?: string
  cardBorder?: string
}

type FamilyPalette = Required<Pick<PaletteSeed, "primary" | "secondary" | "accent" | "price">>

const GRID_DARKEN_AMOUNT = 0.3
const HERO_GRID_DARKEN_AMOUNT = 0.45
const MIN_GRID_BORDER_CONTRAST = 1.6
const MIN_FOOTER_TEXT_CONTRAST = 4.5
const MIN_FOOTER_ACCENT_CONTRAST = 3
const MIN_FOOTER_HERO_CONTRAST = 3
const MAX_AUTO_FOOTER_LUMINANCE = 0.9
const DEFAULT_DARK_TEXT = "#111827"
const DEFAULT_LIGHT_TEXT = "#FFFFFF"

const FAMILY_PALETTES: Record<PaletteFamily, FamilyPalette> = {
  "red-sale": {
    primary: "#B91C1C",
    secondary: "#7A120F",
    accent: "#FFD700",
    price: "#B91C1C",
  },
  "warm-grocery": {
    primary: "#FB8C00",
    secondary: "#9A3412",
    accent: "#FBC02D",
    price: "#FB8C00",
  },
  hygiene: {
    primary: "#0F766E",
    secondary: "#0E7490",
    accent: "#22C55E",
    price: "#0F766E",
  },
  cleaning: {
    primary: "#0288D1",
    secondary: "#0F3A5B",
    accent: "#14B8A6",
    price: "#0288D1",
  },
  monsoon: {
    primary: "#0277BD",
    secondary: "#0F3A5B",
    accent: "#38BDF8",
    price: "#0277BD",
  },
  dairy: {
    primary: "#1D4ED8",
    secondary: "#0F2F66",
    accent: "#FACC15",
    price: "#1D4ED8",
  },
  masala: {
    primary: "#92400E",
    secondary: "#78350F",
    accent: "#F59E0B",
    price: "#C2410C",
  },
  snacks: {
    primary: "#6A1B9A",
    secondary: "#831843",
    accent: "#FFB300",
    price: "#BE185D",
  },
  fresh: {
    primary: "#166534",
    secondary: "#14532D",
    accent: "#84CC16",
    price: "#15803D",
  },
  generic: {
    primary: "#0F766E",
    secondary: "#164E63",
    accent: "#22D3EE",
    price: "#0F766E",
  },
}

const COOL_FAMILIES: PaletteFamily[] = ["hygiene", "cleaning", "monsoon", "fresh"]

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value)
}

function isHexColor(value: unknown): value is string {
  return typeof value === "string" && /^#?(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value.trim())
}

function colorOr(value: unknown, fallback: string): string {
  return isHexColor(value) ? normalizeHex(value) : normalizeHex(fallback)
}

function optionalColor(value: unknown): string | undefined {
  return isHexColor(value) ? normalizeHex(value) : undefined
}

function sameColor(left: unknown, right: unknown): boolean {
  return isHexColor(left) && isHexColor(right) && normalizeHex(left) === normalizeHex(right)
}

function colorStats(hex: string) {
  const rgb = hexToRgb(hex)
  return {
    hue: hueOf(rgb),
    luminance: relativeLuminance(rgb),
    saturation: saturationOf(rgb),
  }
}

function isWashedGridSurface(hex: string): boolean {
  const { luminance, saturation } = colorStats(hex)
  return luminance > 0.82 || saturation < 0.08
}

function isWarmYellowOrange(hex: string): boolean {
  const { hue, saturation, luminance } = colorStats(hex)
  return saturation > 0.35 && luminance > 0.32 && hue >= 32 && hue <= 72
}

function bestTextColor(background: string): string {
  return contrastRatio(DEFAULT_DARK_TEXT, background) >= contrastRatio(DEFAULT_LIGHT_TEXT, background)
    ? DEFAULT_DARK_TEXT
    : DEFAULT_LIGHT_TEXT
}

function isNearWhiteSurface(hex: string): boolean {
  return relativeLuminance(hexToRgb(hex)) >= MAX_AUTO_FOOTER_LUMINANCE
}

function safeAutoFooterBackground(candidate: string, secondary: string, surfacePrimary: string): string {
  if (!isNearWhiteSurface(candidate)) return candidate

  const fallbacks = [
    secondary,
    darken(secondary, 0.35),
    darken(surfacePrimary, 0.45),
  ]
  return fallbacks.find((color) => !isNearWhiteSurface(color)) ?? darken(surfacePrimary, 0.6)
}

function contrastSafeAutoFooterBackground(
  candidate: string,
  secondary: string,
  surfacePrimary: string,
  heroBackground: string,
  familyAccent: string
): string {
  const safeCandidate = safeAutoFooterBackground(candidate, secondary, surfacePrimary)
  const candidateBlendsIntoHero =
    contrastRatio(safeCandidate, heroBackground) < MIN_FOOTER_HERO_CONTRAST &&
    hueDelta(colorStats(safeCandidate).hue, colorStats(heroBackground).hue) < 35
  if (!candidateBlendsIntoHero) return safeCandidate

  const fallbacks = [
    familyAccent,
    secondary,
    darken(secondary, 0.35),
    darken(surfacePrimary, HERO_GRID_DARKEN_AMOUNT),
    darken(surfacePrimary, 0.6),
  ]

  for (const color of fallbacks) {
    const safe = safeAutoFooterBackground(color, secondary, surfacePrimary)
    if (contrastRatio(safe, heroBackground) >= MIN_FOOTER_HERO_CONTRAST) return safe
  }

  return ensureContrast(familyAccent, heroBackground, MIN_FOOTER_HERO_CONTRAST)
}

function ensureReadableText(candidate: string, background: string): string {
  const normalized = colorOr(candidate, bestTextColor(background))
  if (contrastRatio(normalized, background) >= MIN_FOOTER_TEXT_CONTRAST) return normalized
  return bestTextColor(background)
}

function ensureAccentContrast(candidate: string, background: string, fallback: string, minRatio: number): string {
  const normalized = colorOr(candidate, fallback)
  if (contrastRatio(normalized, background) >= minRatio) return normalized

  const adjusted = ensureContrast(normalized, background, minRatio)
  if (contrastRatio(adjusted, background) >= minRatio) return adjusted

  const fallbackColor = colorOr(fallback, bestTextColor(background))
  if (contrastRatio(fallbackColor, background) >= minRatio) return fallbackColor

  return bestTextColor(background)
}

function firstColor(...values: unknown[]): string | undefined {
  for (const value of values) {
    const color = optionalColor(value)
    if (color) return color
  }
  return undefined
}

export function resolveTemplate(zones: FlyerZones, template?: TemplateDefinition | null): TemplateDefinition | undefined {
  return template ?? (zones.templateSlug ? getTemplateBySlug(zones.templateSlug) : undefined)
}

export function resolveTemplateStyle(zones: FlyerZones, template?: TemplateDefinition): TemplateStyle {
  return normalizeTemplatePalette(
    zones.style_json ??
      template?.style_json ??
      template?.style ??
      getTemplatePalette(zones.templateSlug, zones.hero.backgroundImage)
  )
}

function customPaletteFromStyleJson(styleJson: unknown): PaletteSeed {
  if (!isRecord(styleJson)) return {}
  const custom = isRecord(styleJson.palette_custom)
    ? styleJson.palette_custom
    : isRecord(styleJson.paletteCustom)
      ? styleJson.paletteCustom
      : null
  if (!custom) return {}

  return {
    primary: firstColor(custom.heroDominant, custom.hero_dominant, custom.dominant, custom.primary, custom.primary_color),
    heroBackground: firstColor(custom.heroBackground, custom.hero_background, custom.header_background_color),
    secondary: firstColor(custom.heroSecondary, custom.hero_secondary, custom.secondary, custom.secondary_color, custom.footerBackground, custom.footer_background, custom.footer_bg),
    accent: firstColor(custom.accent, custom.accent_color, custom.gridBorder, custom.grid_border, custom.grid_border_color),
    price: firstColor(custom.priceBadgeBackground, custom.price_badge_background, custom.price_badge_color),
    priceText: firstColor(custom.priceBadgeText, custom.price_badge_text),
    gridBackground: firstColor(custom.gridBackground, custom.grid_background, custom.grid_bg),
    gridGutter: firstColor(custom.gridGutter, custom.grid_gutter),
    gridBorder: firstColor(custom.gridBorder, custom.grid_border, custom.grid_border_color),
    footerBackground: firstColor(custom.footerBackground, custom.footer_background, custom.footer_bg),
    footerText: firstColor(custom.footerText, custom.footer_text, custom.footer_text_color),
    footerAccent: firstColor(custom.footerAccent, custom.footer_accent, custom.footer_accent_color),
    dateBadgeBackground: firstColor(custom.dateBadgeBackground, custom.date_badge_background, custom.date_badge_color),
    dateBadgeText: firstColor(custom.dateBadgeText, custom.date_badge_text),
    cardBackground: firstColor(custom.globalCardBackground, custom.global_card_background, custom.productCardBackground, custom.product_card_background, custom.product_card_background_color),
    productNameBackground: firstColor(
      custom.productNameBackground,
      custom.product_name_background,
      custom.product_name_background_color,
      custom.nameBackground,
      custom.name_background,
      custom.cardBackground,
      custom.card_background,
      custom.card_bg
    ),
    productNameTextColor: firstColor(custom.productNameTextColor, custom.product_name_text_color, custom.product_name_text),
    cardBorder: firstColor(custom.cardBorder, custom.card_border),
  }
}

function isDefaultRetailRole(value: unknown, role: keyof TemplateStyle): boolean {
  return sameColor(value, DEFAULT_RETAIL_PALETTE[role])
}

function hasGenericRetailStyle(style: TemplateStyle): boolean {
  return (
    isDefaultRetailRole(style.primary_color, "primary_color") &&
    isDefaultRetailRole(style.accent_color, "accent_color") &&
    isDefaultRetailRole(style.price_badge_color, "price_badge_color") &&
    isDefaultRetailRole(style.grid_bg, "grid_bg") &&
    isDefaultRetailRole(style.footer_bg, "footer_bg")
  )
}

function templateTokens(template: TemplateDefinition | undefined, zones: FlyerZones): string[] {
  const taxonomy = getTemplateTaxonomy(template?.slug ?? zones.templateSlug)
  return [
    template?.slug,
    zones.templateSlug,
    template?.name,
    template?.description,
    template?.category,
    template?.campaign_type,
    template?.occasion_key,
    taxonomy?.campaign_type,
    taxonomy?.occasion_key,
    template?.primary_product_category,
    taxonomy?.primary_product_category,
    ...(template?.tags ?? []),
    ...(template?.product_categories ?? []),
    ...(taxonomy?.product_categories ?? []),
  ]
    .filter((value): value is string => Boolean(value))
    .map((value) => value.toLowerCase())
}

function tokenIncludes(tokens: string[], terms: string[]): boolean {
  return tokens.some((token) => terms.some((term) => token.includes(term)))
}

function classifyPaletteFamily(template: TemplateDefinition | undefined, zones: FlyerZones, style: TemplateStyle): PaletteFamily {
  const tokens = templateTokens(template, zones)
  const taxonomy = getTemplateTaxonomy(template?.slug ?? zones.templateSlug)
  const primaryCategory = (template?.primary_product_category ?? taxonomy?.primary_product_category ?? "").toLowerCase()
  const productCategories = [...(template?.product_categories ?? []), ...(taxonomy?.product_categories ?? [])].map((category) => category.toLowerCase())
  const hasCategory = (terms: string[]) =>
    terms.some((term) => primaryCategory.includes(term) || productCategories.some((category) => category.includes(term)))

  if (tokenIncludes(tokens, ["monsoon", "rain", "rainy"])) return "monsoon"

  // 1) Cool product categories suppress red entirely — a hygiene/cleaning/fresh
  // template must never get a red grid from a slightly-red template primary.
  // (A genuinely red hero still wins because hero-extracted custom colours
  // bypass the family fallback downstream.)
  if (
    hasCategory(["beauty-personal-care", "bathroom-hygiene", "mens-grooming"]) ||
    tokenIncludes(tokens, ["beauty", "hygiene", "personal-care", "personal care", "grooming", "bathroom"])
  )
    return "hygiene"
  if (
    hasCategory(["home-cleaning", "kitchen-cleaning", "toilet-cleaning", "laundry-care"]) ||
    tokenIncludes(tokens, ["cleaning", "clean", "laundry", "detergent", "toilet", "home-care", "home care"])
  )
    return "cleaning"
  if (
    hasCategory(["fresh-produce"]) ||
    tokenIncludes(tokens, ["fresh-produce", "fresh produce", "fruits", "veggies", "vegetables", "harvest", "farm"])
  )
    return "fresh"

  // 2) A clearly, strongly red/magenta primary is a true red sale and wins over
  // the remaining warm/neutral categories.
  const primary = optionalColor(template?.color_palette?.primary) ?? colorOr(style.primary_color, DEFAULT_RETAIL_PALETTE.primary_color)
  const { hue, saturation, luminance } = colorStats(primary)
  const isStrongRed = saturation > 0.4 && (hue <= 18 || hue >= 342)
  if (isStrongRed) return "red-sale"

  // 3) Remaining warm / neutral categories.
  if (hasCategory(["dairy-breakfast"]) || tokenIncludes(tokens, ["dairy", "breakfast", "milk", "curd"])) return "dairy"
  if (hasCategory(["masala-spices", "cooking-oil-ghee"]) || tokenIncludes(tokens, ["masala", "spice", "spices"])) return "masala"
  if (
    hasCategory(["snacks-namkeen", "tea-biscuits"]) ||
    tokenIncludes(tokens, ["snack", "biscuit", "biscuits", "tiffin", "cookie", "namkeen"])
  )
    return "snacks"
  if (hasCategory(["staples", "general-grocery"]) || tokenIncludes(tokens, ["grocery", "staples", "pantry"]))
    return "warm-grocery"

  // 4) No clear category → use the primary colour, then sale/festival copy.
  if (isWarmYellowOrange(primary) || (luminance > 0.55 && saturation > 0.18 && hue >= 20 && hue <= 60)) return "warm-grocery"
  if (tokenIncludes(tokens, ["festival", "weekend", "sale", "mega", "offer", "mahotsav", "utsav"])) return "warm-grocery"

  return "generic"
}

function isWarmRedHue(hex: string): boolean {
  const { hue, saturation } = colorStats(hex)
  return saturation > 0.3 && (hue <= 30 || hue >= 320)
}

function hueDelta(a: number, b: number): number {
  const d = Math.abs(a - b) % 360
  return d > 180 ? 360 - d : d
}

function isCoolHue(hex: string): boolean {
  const { hue, saturation } = colorStats(hex)
  return saturation > 0.2 && hue >= 150 && hue <= 280
}

/**
 * Keep the surface (grid/footer) colour in the family's hue lane when we are
 * falling back to a template/style colour (not a genuine hero-extracted custom
 * palette). Prevents a stray warm/red template primary from painting a cool
 * category red, and vice-versa. Hero-extracted custom colours are trusted.
 */
function guardSurfacePrimary(primary: string, family: PaletteFamily, usingCustomPrimary: boolean): string {
  if (usingCustomPrimary) return primary
  const familyPalette = FAMILY_PALETTES[family]
  if (COOL_FAMILIES.includes(family) && isWarmRedHue(primary)) return familyPalette.primary
  if ((family === "warm-grocery" || family === "masala") && isCoolHue(primary)) return familyPalette.primary
  return primary
}

function stylePrimary(style: TemplateStyle, template: TemplateDefinition | undefined, family: PaletteFamily, custom: PaletteSeed): string {
  const familyPalette = FAMILY_PALETTES[family]
  const templatePrimary = optionalColor(template?.color_palette?.primary)
  if (custom.primary) return custom.primary
  if (isDefaultRetailRole(style.primary_color, "primary_color") && templatePrimary) return templatePrimary
  if (!isDefaultRetailRole(style.primary_color, "primary_color")) return colorOr(style.primary_color, familyPalette.primary)
  return templatePrimary ?? familyPalette.primary
}

function styleAccent(style: TemplateStyle, template: TemplateDefinition | undefined, family: PaletteFamily, custom: PaletteSeed): string {
  const familyPalette = FAMILY_PALETTES[family]
  const templateAccent = optionalColor(template?.color_palette?.accent)
  const rawAccent = custom.accent ?? (isDefaultRetailRole(style.accent_color, "accent_color") ? templateAccent : optionalColor(style.accent_color)) ?? familyPalette.accent

  if (COOL_FAMILIES.includes(family) && isWarmYellowOrange(rawAccent)) return familyPalette.accent
  if (isDefaultRetailRole(rawAccent, "accent_color") && family !== "red-sale") return familyPalette.accent
  return rawAccent
}

function styleSecondary(style: TemplateStyle, family: PaletteFamily, custom: PaletteSeed, primary: string): string {
  const familyPalette = FAMILY_PALETTES[family]
  if (custom.secondary) return custom.secondary
  if (family === "cleaning" || family === "hygiene" || family === "monsoon") return familyPalette.secondary
  if (!isDefaultRetailRole(style.footer_bg, "footer_bg")) return colorOr(style.footer_bg, familyPalette.secondary)
  return familyPalette.secondary ?? darken(primary, 0.55)
}

function stylePrice(style: TemplateStyle, custom: PaletteSeed): string {
  if (custom.price) return custom.price
  if (!isDefaultRetailRole(style.price_badge_color, "price_badge_color")) return colorOr(style.price_badge_color, DEFAULT_RETAIL_PALETTE.price_badge_color)
  return DEFAULT_RETAIL_PALETTE.price_badge_color
}

export function templateDefaultGridBackground(template: TemplateDefinition | undefined, style: TemplateStyle): string {
  return colorOr(template?.defaultZones.productGrid.productAreaBackground, style.product_area_background_color ?? style.grid_bg)
}

export function templateDefaultFooterBackground(template: TemplateDefinition | undefined, style: TemplateStyle): string {
  return colorOr(template?.defaultZones.footer.backgroundColor, style.footer_background_color ?? style.footer_bg)
}

function templateDefaultPriceBackground(template: TemplateDefinition | undefined, style: TemplateStyle): string {
  return colorOr(template?.defaultZones.pricing_settings?.price_badge_color ?? template?.defaultZones.productGrid.priceBadgeColor, style.price_badge_color)
}

function templateDefaultCardBackground(template: TemplateDefinition | undefined, style: TemplateStyle): string {
  return colorOr(template?.defaultZones.productGrid.globalCardBackground ?? template?.defaultZones.productGrid.cardBackground, style.card_bg)
}

export function hasCustomColor(current: unknown, templateDefault: unknown, styleDefault: unknown): boolean {
  const normalized = optionalColor(current)
  if (!normalized) return false
  return !sameColor(normalized, templateDefault) && !sameColor(normalized, styleDefault)
}

function deriveGridBackground(primary: string, style: TemplateStyle, family: PaletteFamily, custom: PaletteSeed): string {
  if (custom.gridBackground) return custom.gridBackground
  if (custom.primary) {
    const source = colorStats(primary).luminance > 0.75 && custom.secondary ? custom.secondary : primary
    return darken(source, HERO_GRID_DARKEN_AMOUNT)
  }
  const savedGrid = colorOr(style.product_area_background_color ?? style.grid_bg, DEFAULT_RETAIL_PALETTE.grid_bg)
  if (hasGenericRetailStyle(style) || isWashedGridSurface(savedGrid) || family !== "generic") return darken(primary, GRID_DARKEN_AMOUNT)
  return savedGrid
}

function deriveCardBorder(gridBackground: string, cardBackground: string, accent: string, custom: PaletteSeed): string {
  if (custom.cardBorder) return custom.cardBorder
  const softAccent = lighten(gridBackground, 0.5)
  return contrastRatio(softAccent, cardBackground) >= 1.2 ? softAccent : ensureAccentContrast(accent, cardBackground, gridBackground, 1.35)
}

export function resolveFlyerSurfacePalette(
  zones: FlyerZones,
  templateOverride?: TemplateDefinition | null
): ResolvedFlyerPalette {
  // Surface priority, highest to lowest:
  // 1. Explicit manual overrides from user color controls.
  // 2. Hero-derived `style_json.palette_custom` roles.
  // 3. Saved/template surface colors that differ from template defaults.
  // 4. Family palette fallback based on taxonomy/copy.
  // 5. DEFAULT_RETAIL_PALETTE last-resort roles.
  const template = resolveTemplate(zones, templateOverride)
  const style = resolveTemplateStyle(zones, template)
  const family = classifyPaletteFamily(template, zones, style)
  const custom = {
    ...customPaletteFromStyleJson(template?.style_json),
    ...customPaletteFromStyleJson(zones.style_json),
  }
  const hasHeroCustomPalette = Boolean(custom.primary || custom.gridBackground || custom.footerBackground || custom.secondary)

  const heroDominant = stylePrimary(style, template, family, custom)
  // The grid/footer surface stays in the family hue lane unless the colour came
  // from a genuine hero-extracted custom palette (then we trust the hero).
  const surfacePrimary = guardSurfacePrimary(heroDominant, family, Boolean(custom.primary))
  const heroBackground = custom.heroBackground ?? colorOr(style.header_background_color, lighten(surfacePrimary, 0.86))
  const secondary = styleSecondary(style, family, custom, surfacePrimary)
  const templateAccent = styleAccent(style, template, family, custom)

  const currentGridBackground = colorOr(zones.productGrid.productAreaBackground, style.grid_bg)
  const defaultGridBackground = templateDefaultGridBackground(template, style)
  const hasManualGridBackground = zones.productGrid.productAreaBackgroundManualOverride === true
  const hasCustomGridBackground =
    hasManualGridBackground ||
    (!hasHeroCustomPalette && hasCustomColor(currentGridBackground, defaultGridBackground, style.grid_bg))
  const gridBackground = hasCustomGridBackground ? currentGridBackground : deriveGridBackground(surfacePrimary, style, family, custom)
  const gridGutter = hasCustomGridBackground ? gridBackground : custom.gridGutter ?? gridBackground

  const gridBorderBase = custom.gridBorder ?? templateAccent
  const gridBorder = ensureAccentContrast(gridBorderBase, gridBackground, templateAccent, MIN_GRID_BORDER_CONTRAST)

  const currentFooterBackground = colorOr(zones.footer.backgroundColor, style.footer_bg)
  const defaultFooterBackground = templateDefaultFooterBackground(template, style)
  const hasTrustedFooterBackground = zones.footer.footerBackgroundManualOverride === true
  const hasCustomFooterBackground =
    hasTrustedFooterBackground ||
    (!hasHeroCustomPalette && hasCustomColor(currentFooterBackground, defaultFooterBackground, style.footer_bg))
  const rawFooterBackground = hasCustomFooterBackground ? currentFooterBackground : custom.footerBackground ?? secondary
  const footerBackground = hasTrustedFooterBackground
    ? rawFooterBackground
    : contrastSafeAutoFooterBackground(
        rawFooterBackground,
        custom.footerBackground ?? secondary,
        surfacePrimary,
        heroBackground,
        templateAccent
      )

  // Footer text + accent are auto-derived from the background unless the user
  // explicitly picked them in the editor (override flag). Without the flag the
  // stored textColor/accentColor are treated as stale from a prior palette and
  // ignored, so a bg change always lands on a readable text/accent pair.
  const hasFooterTextOverride = zones.footer.footerTextColorOverride === true
  const footerTextBase = hasFooterTextOverride
    ? zones.footer.textColor
    : custom.footerText ?? bestTextColor(footerBackground)
  const footerText = ensureReadableText(footerTextBase, footerBackground)

  const hasFooterAccentOverride = zones.footer.footerAccentColorOverride === true
  const footerAccentBase = hasFooterAccentOverride
    ? zones.footer.accentColor ?? custom.footerAccent ?? templateAccent
    : custom.footerAccent ?? templateAccent
  const footerAccent = ensureAccentContrast(footerAccentBase, footerBackground, footerText, MIN_FOOTER_ACCENT_CONTRAST)

  const currentPriceBackground = zones.pricing_settings?.price_badge_color ?? zones.productGrid.priceBadgeColor
  const defaultPriceBackground = templateDefaultPriceBackground(template, style)
  const hasCustomPriceBackground = hasCustomColor(currentPriceBackground, defaultPriceBackground, style.price_badge_color)
  const priceBadgeBackground = hasCustomPriceBackground ? colorOr(currentPriceBackground, heroDominant) : stylePrice(style, custom)
  const priceBadgeText = ensureReadableText(custom.priceText ?? bestTextColor(priceBadgeBackground), priceBadgeBackground)

  const currentDateBackground = firstColor(zones.hero.date_container?.background_color, zones.hero.dateBadgeColor)
  const styleDateBackground = optionalColor(style.date_badge_color) ?? templateAccent
  const hasCustomDateBackground = hasCustomColor(currentDateBackground, styleDateBackground, styleDateBackground)
  const dateBadgeBackground = custom.dateBadgeBackground ?? (hasCustomDateBackground ? colorOr(currentDateBackground, styleDateBackground) : styleDateBackground)
  const dateBadgeText = ensureReadableText(custom.dateBadgeText ?? zones.hero.date_container?.text_color ?? bestTextColor(dateBadgeBackground), dateBadgeBackground)

  const currentCardBackground = zones.productGrid.globalCardBackground ?? zones.productGrid.cardBackground
  const defaultCardBackground = templateDefaultCardBackground(template, style)
  const hasCustomCardBackground = hasCustomColor(currentCardBackground, defaultCardBackground, style.card_bg)
  const cardBackground = hasCustomCardBackground ? colorOr(currentCardBackground, style.card_bg) : custom.cardBackground ?? colorOr(style.card_bg, "#FFFFFF")
  const productNameBackground = firstColor(zones.productGrid.productNameBackground, style.product_name_background_color, custom.productNameBackground)
  const productNameTextColor = colorOr(zones.productGrid.productNameTextColor ?? style.product_name_text_color ?? custom.productNameTextColor, DEFAULT_DARK_TEXT)
  const cardBorder = deriveCardBorder(gridBackground, cardBackground, gridBorder, custom)

  // Opt-in palette diagnostics (set NEXT_PUBLIC_DEBUG_PALETTE=1). Logs the per-
  // template reasoning so mis-mapped grids/footers are easy to trace.
  if (process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_DEBUG_PALETTE === "1") {
    const source = custom.primary ? "hero-custom" : hasGenericRetailStyle(style) ? "family-fallback" : "template-style"
    const guarded = !custom.primary && surfacePrimary !== heroDominant
    console.info("[palette]", {
      slug: template?.slug ?? zones.templateSlug ?? "(unknown)",
      paletteSource: source,
      family,
      heroBackground,
      dominant: heroDominant,
      surfacePrimary,
      gridBackground,
      gridGutter,
      footerBackground,
      priceBadgeBackground,
      reason: guarded
        ? `surface guarded into ${family} hue lane (raw dominant ${heroDominant} off-family)`
        : `${source} drives ${family} surface`,
    })
  }

  return {
    heroDominant,
    heroBackground,
    heroSecondary: secondary,
    gridBackground,
    gridGutter,
    gridBorder,
    footerBackground,
    footerText,
    footerAccent,
    priceBadgeBackground,
    priceBadgeText,
    dateBadgeBackground,
    dateBadgeText,
    cardBackground,
    productNameBackground,
    productNameTextColor,
    cardBorder,
    accent: footerAccent,
  }
}
