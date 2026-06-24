import { normalizePricingSettings } from "@/lib/discount"
import { makeDefaultProductState } from "@/lib/flyer"
import { getQuickGridLayout } from "@/lib/grid-layouts"
import type { AILabGenerationResult, AILabInputs } from "@/lib/ai-lab/types"
import type { BasketItem, BasketWithItems } from "@/lib/baskets"
import type { StoreProfile } from "@/lib/store-profile"
import type { FlyerZones, Lang, Product, ProductState, TemplateStyle } from "@/lib/types"

function toFlyerLang(language: string): Lang {
  return language === "hi" || language === "mr" ? language : "en"
}

function columnsFor(count: number): FlyerZones["productGrid"]["columns"] {
  if (count >= 13) return 5
  if (count >= 10) return 4
  if (count >= 5) return 3
  return 2
}

export function aiLabBasketItemToProduct(item: BasketItem, index: number): Product {
  return {
    id: item.id || `ai-item-${index}`,
    name: item.product_name,
    sale_price: item.price ?? 0,
    regular_price: item.mrp ?? null,
    unit: item.unit ?? null,
    image_url: item.image_url ?? null,
    image_source: item.image_url ? "bank" : null,
  }
}

function productStateForItem(item: BasketItem, index: number): ProductState {
  const productId = item.id || `ai-item-${index}`
  const base = makeDefaultProductState(productId, index)
  return {
    ...base,
    image_url: item.image_url ?? null,
    custom_image_url: item.image_url ?? null,
    override: {
      ...base.override,
      name: item.product_name,
      sale_price: item.price ?? undefined,
      regular_price: item.mrp ?? undefined,
      unit: item.unit ?? undefined,
      image_url: item.image_url ?? undefined,
      custom_image_url: item.image_url ?? undefined,
    },
  }
}

function resultText(result: AILabGenerationResult) {
  return `${result.offer_headline} ${result.offer_subheadline}`.toLowerCase()
}

function basketText(basket?: BasketWithItems | null) {
  return `${basket?.name ?? ""} ${basket?.items.map((item) => item.product_name).join(" ") ?? ""}`.toLowerCase()
}

const DEFAULT_AI_FLYER_PALETTE: TemplateStyle = {
  primary_color: "#0F766E",
  accent_color: "#FACC15",
  header_background_color: "#0F766E",
  grid_bg: "#ECFDF5",
  product_area_background_color: "#ECFDF5",
  card_bg: "#FFF7ED",
  product_card_background_color: "#FFF7ED",
  card_background_color: "#FFF7ED",
  grid_border_color: "#84CC16",
  price_badge_color: "#EA580C",
  discount_badge_bg: "#166534",
  discount_badge_color: "#166534",
  mrp_badge_color: "#F59E0B",
  date_badge_color: "#FACC15",
  footer_bg: "#134E4A",
  footer_background_color: "#134E4A",
  footer_text_color: "#FFFFFF",
  footer_accent_color: "#FDE68A",
}

function categoryPaletteFallback(result: AILabGenerationResult, basket?: BasketWithItems | null): TemplateStyle | null {
  const basketSignal = basketText(basket)
  const text = `${basketSignal} ${resultText(result)}`
  if (/beauty|skin|skincare|personal care|hygiene|shampoo|cream|women/.test(text)) {
    return {
      primary_color: "#BE185D",
      accent_color: "#F9E4A8",
      grid_bg: "#FCE7F3",
      card_bg: "#FFF7ED",
      grid_border_color: "#F9A8D4",
      price_badge_color: "#DC2626",
      discount_badge_bg: "#16A34A",
      footer_bg: "#4A102A",
      footer_text_color: "#FFF7ED",
      footer_accent_color: "#F9E4A8",
    }
  }
  if (/monsoon|rain|rainy|chai|pakoda/.test(text)) {
    return {
      primary_color: "#166534",
      accent_color: "#FACC15",
      grid_bg: "#DCFCE7",
      card_bg: "#FFF7ED",
      grid_border_color: "#65A30D",
      price_badge_color: "#EA580C",
      discount_badge_bg: "#166534",
      footer_bg: "#14532D",
      footer_text_color: "#F0FDF4",
      footer_accent_color: "#FACC15",
    }
  }
  if (/holi|gulal|rang|colour|color/.test(text)) {
    return {
      primary_color: "#F97316",
      accent_color: "#FACC15",
      grid_bg: "#FFF7ED",
      card_bg: "#FFFBEB",
      grid_border_color: "#FB7185",
      price_badge_color: "#DC2626",
      discount_badge_bg: "#16A34A",
      footer_bg: "#9A3412",
      footer_text_color: "#FFFFFF",
      footer_accent_color: "#FDE047",
    }
  }
  if (/biscuit|snack|chips|namkeen|cookie|wafer|chocolate/.test(text)) {
    return {
      primary_color: "#DC2626",
      accent_color: "#FACC15",
      grid_bg: "#FEF3C7",
      card_bg: "#FFF7ED",
      grid_border_color: "#F97316",
      price_badge_color: "#DC2626",
      discount_badge_bg: "#16A34A",
      footer_bg: "#78350F",
      footer_text_color: "#FFF7ED",
      footer_accent_color: "#FACC15",
    }
  }
  if (/oil|ghee/.test(text)) {
    return {
      primary_color: "#B45309",
      accent_color: "#FACC15",
      grid_bg: "#FEF3C7",
      card_bg: "#FFFBEB",
      grid_border_color: "#D97706",
      price_badge_color: "#DC2626",
      discount_badge_bg: "#15803D",
      footer_bg: "#422006",
      footer_text_color: "#FFFBEB",
      footer_accent_color: "#FACC15",
    }
  }
  if (/fruit|vegetable|produce|tomato|onion|potato|fresh/.test(text)) {
    return {
      primary_color: "#15803D",
      accent_color: "#FBBF24",
      grid_bg: "#ECFDF5",
      card_bg: "#FFF7ED",
      grid_border_color: "#84CC16",
      price_badge_color: "#EA580C",
      discount_badge_bg: "#166534",
      footer_bg: "#14532D",
      footer_text_color: "#FFFFFF",
      footer_accent_color: "#FDE68A",
    }
  }
  if (/dairy|milk|butter|cheese|paneer|breakfast|corn flakes|cereal/.test(text)) {
    return {
      primary_color: "#2563EB",
      accent_color: "#FACC15",
      grid_bg: "#EFF6FF",
      card_bg: "#FFF7ED",
      grid_border_color: "#93C5FD",
      price_badge_color: "#DC2626",
      discount_badge_bg: "#0F766E",
      footer_bg: "#1E3A8A",
      footer_text_color: "#FFFFFF",
      footer_accent_color: "#FDE68A",
    }
  }
  if (/clean|detergent|dishwash|floor|phenyl|soap powder|home care|household/.test(text)) {
    return {
      primary_color: "#0E7490",
      accent_color: "#A3E635",
      grid_bg: "#ECFEFF",
      card_bg: "#F8FAFC",
      grid_border_color: "#67E8F9",
      price_badge_color: "#DC2626",
      discount_badge_bg: "#15803D",
      footer_bg: "#164E63",
      footer_text_color: "#FFFFFF",
      footer_accent_color: "#D9F99D",
    }
  }
  if (/rice|atta|dal|flour|sugar|pantry|staple|masala|spice/.test(text)) {
    return {
      primary_color: "#B45309",
      accent_color: "#FACC15",
      grid_bg: "#FEF3C7",
      card_bg: "#FFF7ED",
      grid_border_color: "#D97706",
      price_badge_color: "#DC2626",
      discount_badge_bg: "#15803D",
      footer_bg: "#78350F",
      footer_text_color: "#FFFBEB",
      footer_accent_color: "#FACC15",
    }
  }
  return null
}

function paletteFromResultFields(result: AILabGenerationResult): TemplateStyle {
  return {
    primary_color: result.primary_color,
    accent_color: result.accent_color,
    header_background_color: result.primary_color,
    grid_bg: result.product_area_background,
    product_area_background_color: result.product_area_background,
    card_bg: result.card_background_color,
    product_card_background_color: result.card_background_color,
    card_background_color: result.card_background_color,
    grid_border_color: result.accent_color,
    price_badge_color: result.price_badge_color,
    discount_badge_bg: result.offer_badge_color,
    discount_badge_color: result.offer_badge_color,
    mrp_badge_color: result.accent_color,
    date_badge_color: result.accent_color,
    footer_bg: result.footer_background_color,
    footer_background_color: result.footer_background_color,
    footer_text_color: result.footer_text_color,
    footer_accent_color: result.accent_color,
  }
}

function isPureWhite(color?: string | null) {
  return Boolean(color && /^#(?:fff|ffffff)$/i.test(color.trim()))
}

type PaletteSource = Partial<TemplateStyle> | undefined

function paletteValue(source: PaletteSource, keys: Array<keyof TemplateStyle>) {
  for (const key of keys) {
    const value = source?.[key]
    if (typeof value === "string" && value.trim()) return value
  }
  return undefined
}

function resolvePaletteColor(
  raw: PaletteSource,
  fallback: PaletteSource,
  defaults: TemplateStyle,
  keys: Array<keyof TemplateStyle>,
  defaultKey: keyof TemplateStyle,
  options?: { avoidWhite?: boolean }
): string {
  const defaultValue = paletteValue(defaults, keys) ?? defaults[defaultKey] ?? DEFAULT_AI_FLYER_PALETTE.primary_color
  const candidates = [paletteValue(raw, keys), paletteValue(fallback, keys), defaultValue]
  for (const candidate of candidates) {
    if (!candidate) continue
    if (options?.avoidWhite && isPureWhite(candidate)) continue
    return candidate
  }
  return defaultValue
}

function completePalette(raw: Partial<TemplateStyle> | undefined, fallback: TemplateStyle): TemplateStyle {
  const primaryColor = resolvePaletteColor(raw, fallback, DEFAULT_AI_FLYER_PALETTE, ["primary_color"], "primary_color", { avoidWhite: true })
  const accentColor = resolvePaletteColor(raw, fallback, DEFAULT_AI_FLYER_PALETTE, ["accent_color"], "accent_color", { avoidWhite: true })
  const headerBg = resolvePaletteColor(raw, fallback, DEFAULT_AI_FLYER_PALETTE, ["header_background_color", "primary_color"], "header_background_color", { avoidWhite: true })
  const gridBg = resolvePaletteColor(raw, fallback, DEFAULT_AI_FLYER_PALETTE, ["product_area_background_color", "grid_bg"], "grid_bg", { avoidWhite: true })
  const cardBg = resolvePaletteColor(raw, fallback, DEFAULT_AI_FLYER_PALETTE, ["product_card_background_color", "card_background_color", "card_bg"], "card_bg", { avoidWhite: true })
  const gridBorder = resolvePaletteColor(raw, fallback, DEFAULT_AI_FLYER_PALETTE, ["grid_border_color", "accent_color"], "grid_border_color", { avoidWhite: true })
  const priceBadge = resolvePaletteColor(raw, fallback, DEFAULT_AI_FLYER_PALETTE, ["price_badge_color"], "price_badge_color", { avoidWhite: true })
  const discountBadge = resolvePaletteColor(raw, fallback, DEFAULT_AI_FLYER_PALETTE, ["discount_badge_color", "discount_badge_bg"], "discount_badge_bg", { avoidWhite: true })
  const mrpBadge = resolvePaletteColor(raw, fallback, DEFAULT_AI_FLYER_PALETTE, ["mrp_badge_color", "accent_color"], "mrp_badge_color", { avoidWhite: true })
  const dateBadge = resolvePaletteColor(raw, fallback, DEFAULT_AI_FLYER_PALETTE, ["date_badge_color", "accent_color"], "date_badge_color", { avoidWhite: true })
  const footerBg = resolvePaletteColor(raw, fallback, DEFAULT_AI_FLYER_PALETTE, ["footer_background_color", "footer_bg"], "footer_bg", { avoidWhite: true })
  const footerText = resolvePaletteColor(raw, fallback, DEFAULT_AI_FLYER_PALETTE, ["footer_text_color"], "footer_text_color")
  const footerAccent = resolvePaletteColor(raw, fallback, DEFAULT_AI_FLYER_PALETTE, ["footer_accent_color", "accent_color"], "footer_accent_color", { avoidWhite: true })

  return {
    primary_color: primaryColor,
    accent_color: accentColor,
    header_background_color: headerBg,
    grid_bg: gridBg,
    product_area_background_color: gridBg,
    card_bg: cardBg,
    product_card_background_color: cardBg,
    card_background_color: cardBg,
    grid_border_color: gridBorder,
    price_badge_color: priceBadge,
    discount_badge_bg: discountBadge,
    discount_badge_color: discountBadge,
    mrp_badge_color: mrpBadge,
    date_badge_color: dateBadge,
    footer_bg: footerBg,
    footer_background_color: footerBg,
    footer_text_color: footerText,
    footer_accent_color: footerAccent,
  }
}

function paletteFor(result: AILabGenerationResult, basket?: BasketWithItems | null): TemplateStyle {
  const fallback = categoryPaletteFallback(result, basket) ?? paletteFromResultFields(result)
  return completePalette(result.palette, fallback)
}

export function assembleAIFlyer(
  result: AILabGenerationResult,
  inputs: AILabInputs,
  basket: BasketWithItems,
  store: StoreProfile
): { zones: FlyerZones; productStates: ProductState[] } {
  const items = basket.items.slice(0, 15)
  const productIds = items.map((item, index) => item.id || `ai-item-${index}`)
  const columns = columnsFor(items.length)
  const palette = paletteFor(result, basket)
  const pricingSettings = normalizePricingSettings({
    price_badge_color: palette.price_badge_color,
    mrp_badge_color: palette.mrp_badge_color ?? palette.accent_color,
    offer_badge_color: palette.discount_badge_bg,
    show_mrp: true,
    show_offer_badge: true,
    offer_badge_type: "save",
    price_tag_style: "mrp_sale_save",
  })

  const zones: FlyerZones = {
    language: toFlyerLang(inputs.language),
    copyOverrides: {},
    templateSlug: "ai-lab-generated",
    pricing_settings: pricingSettings,
    store_overrides: {
      logo_url: store.logo_url ?? null,
      store_name: store.name,
      address: store.address ?? null,
      whatsapp_number: store.whatsapp_number ?? store.phone ?? null,
      phone: store.phone ?? null,
    },
    hero: {
      backgroundImage: result.hero_image_url,
      hero_mode: "designed_image",
      hero_image_fit: "fill",
      hero_image_offset_y: -80,
      headline: result.offer_headline,
      subheadline: result.offer_subheadline,
      offerDate: result.offer_date_text,
      dateBadgeVisible: false,
      show_date_badge: false,
      dateBadgeColor: palette.date_badge_color ?? palette.accent_color,
      overlayDarkness: 0,
      textColor: "#FFFFFF",
      textSize: "large",
      textAlign: "center",
      logoVisible: true,
      logo_position: "top-left",
      logoPosition: "top-left",
      logo_size: "medium",
      logoSize: "medium",
      show_logo_placeholder: true,
      show_headline_overlay: false,
      show_subheadline_overlay: false,
      date_container: {
        enabled: false,
        text: result.offer_date_text,
        position: "bottom-center",
        background_color: palette.date_badge_color ?? palette.accent_color,
        text_color: "#111111",
        radius: 999,
        opacity: 1,
        font_size: 14,
      },
    },
    productGrid: {
      productIds,
      columns,
      productCount: items.length,
      cardBackground: palette.card_bg,
      globalCardBackground: palette.card_bg,
      productAreaBackground: palette.grid_bg,
      priceBadgeColor: palette.price_badge_color,
      discountBadgeBg: palette.discount_badge_bg,
      gridBorderColor: palette.grid_border_color,
      priceBadgeStyle: "standard_retail",
      priceBadgeSize: 0,
      cardStyle: "white-rounded",
      cardSpacing: 4,
      cardRadius: 8,
      imageScale: 1,
      product_image_position: { x: 0, y: 0 },
      showProductName: true,
      showMRP: true,
      showDiscount: true,
      grid_layout: getQuickGridLayout(result.recommended_layout, items.length),
    },
    footer: {
      backgroundColor: palette.footer_bg,
      textColor: palette.footer_text_color,
      accentColor: palette.footer_accent_color,
      logoVisible: true,
      socialIconsVisible: true,
      qrVisible: false,
    },
  }

  return {
    zones,
    productStates: items.map(productStateForItem),
  }
}
