import type { PaperSize, ProductState } from "@/lib/types"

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
    positionIndex,
    override: {
      image_scale_pct: 100,
    },
    visibility: {
      show_price: true,
      show_mrp_label: true,
      show_offer_badge: true,
    },
    offer_badge: {
      type: "percentage",
      size_pct: 0,
    },
    pricing_container: {
      style_override: "default",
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
