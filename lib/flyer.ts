import type { PaperSize, ProductState } from "@/lib/types"
import { DEFAULT_PRODUCT_CARD_BACKGROUND } from "@/lib/product-card-background"

export const SHELFSNAP_BRAND = {
  name: "ShelfSnap",
  black: "#050505",
  red: "#E11D2A",
  white: "#ffffff",
  warmGold: "#FFD700",
  leafGreen: "#1f9d55",
  skyBlue: "#0ea5e9",
}

export const paperDimensions: Record<PaperSize, { width: number; height: number }> = {
  A5: { width: 559, height: 794 },
  A4: { width: 794, height: 1123 },
  A3: { width: 1123, height: 1587 },
  Social: { width: 800, height: 1000 },
}

export function getPaperDimensions(size: PaperSize) {
  return paperDimensions[size]
}

export function makeDefaultProductState(productId: string, positionIndex: number): ProductState {
  return {
    productId,
    product_id: productId,
    positionIndex,
    slot_index: positionIndex,
    hidden: false,
    removed_from_flyer: false,
    card_background_color: DEFAULT_PRODUCT_CARD_BACKGROUND,
    card_background_color_override: false,
    card_transparent: false,
    image_scale: 100,
    image_offset_x: 0,
    image_offset_y: 0,
    use_global_pricing: true,
    show_price: true,
    show_mrp: true,
    show_offer_badge: true,
    offer_badge_type: "save",
    price_badge_size: 0,
    mrp_badge_size: 0,
    offer_badge_size: 0,
    pricing_container_style: "mrp_sale_save",
    pricing_container_size: 0,
    product_name_font_size: 0,
    override: {
      image_scale_pct: 100,
    },
    visibility: {
      show_price: true,
      show_mrp_label: true,
      show_offer_badge: true,
    },
    offer_badge: {
      type: "save",
      size_pct: 0,
    },
    pricing_container: {
      style_override: "mrp_sale_save",
      size_pct: 0,
    },
    name_font_size_pct: 0,
  }
}

export function getDefaultDateRange(base = new Date()) {
  const from = new Date(base)
  const to = new Date(base)
  to.setDate(from.getDate() + 7)
  return {
    valid_from: from.toISOString().slice(0, 10),
    valid_to: to.toISOString().slice(0, 10),
  }
}
