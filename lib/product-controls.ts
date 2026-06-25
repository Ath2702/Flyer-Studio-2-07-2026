import type { Product, ProductState } from "@/lib/types"
import {
  DEFAULT_PRODUCT_CARD_BACKGROUND,
  hasExplicitProductCardBackgroundOverride,
} from "@/lib/product-card-background"

export { DEFAULT_PRODUCT_CARD_BACKGROUND } from "@/lib/product-card-background"

// Single source of truth for the global product image scale default. Every code
// path that reads productGrid.imageScale must fall back to THIS value so the
// grid render, the Edit Product preview, and the scale sliders always agree — a
// product can never render at a different size than its editor shows. 125% reads
// well across layouts (fills cards without leaving images small behind badges).
export const DEFAULT_PRODUCT_IMAGE_SCALE = 1.25

type ProductLite = Pick<Product, "id" | "name" | "sale_price" | "regular_price" | "unit" | "image_url">

interface SlotActionInput {
  productIds: string[]
  productStates: ProductState[]
}

interface InsertProductIntoSlotInput extends SlotActionInput {
  productId: string
  slotIndex: number
}

interface SwapProductSlotsInput extends SlotActionInput {
  sourceProductId: string
  targetProductId: string
}

function baseProductState(productId: string, slotIndex: number): ProductState {
  return {
    productId,
    product_id: productId,
    positionIndex: slotIndex,
    slot_index: slotIndex,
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

function normalizePricingStyle(style?: ProductState["pricing_container"]["style_override"] | ProductState["pricing_container_style"]) {
  if (!style || style === "default" || style === "retail_split" || style === "strikethrough-stack") return "mrp_sale_save"
  if (style === "compact-pill") return "pill"
  if (style === "boxed") return "box"
  if (style === "floating-badge") return "classic_red"
  return style
}

function hasSavings(product?: ProductLite, state?: ProductState) {
  const regular = state?.override?.regular_price ?? product?.regular_price
  const sale = state?.override?.sale_price ?? product?.sale_price
  return Boolean(regular && sale && regular > sale)
}

export function normalizeProductControls(state: ProductState, product?: ProductLite): ProductState {
  const slotIndex = state.slot_index ?? state.positionIndex ?? 0
  const showMrp = state.show_mrp ?? state.visibility?.show_mrp_label ?? Boolean(product?.regular_price)
  const showOfferBadge = state.show_offer_badge ?? state.visibility?.show_offer_badge ?? hasSavings(product, state)
  const offerBadgeType = state.offer_badge_type ?? state.offer_badge?.type ?? "save"
  const pricingContainerStyle = normalizePricingStyle(state.pricing_container_style ?? state.pricing_container?.style_override)
  const pricingContainerSize = state.pricing_container_size ?? state.pricing_container?.size_pct ?? state.pricing_container_size_pct ?? 0
  const imageScale = state.image_scale ?? state.override?.image_scale_pct ?? 100
  const productNameSize = state.product_name_font_size ?? state.name_font_size_pct ?? 0
  const hasCardBackgroundOverride = hasExplicitProductCardBackgroundOverride(
    state.card_background_color,
    state.card_background_color_override
  )

  return {
    ...state,
    productId: state.productId,
    product_id: state.product_id ?? state.productId,
    positionIndex: slotIndex,
    slot_index: slotIndex,
    hidden: state.hidden ?? false,
    removed_from_flyer: state.removed_from_flyer ?? false,
    card_background_color: state.card_background_color ?? DEFAULT_PRODUCT_CARD_BACKGROUND,
    card_background_color_override: hasCardBackgroundOverride,
    card_transparent: state.card_transparent ?? false,
    image_scale: imageScale,
    image_offset_x: state.image_offset_x ?? 0,
    image_offset_y: state.image_offset_y ?? 0,
    use_global_pricing: state.use_global_pricing ?? true,
    show_price: state.show_price ?? state.visibility?.show_price ?? true,
    show_mrp: showMrp,
    show_offer_badge: showOfferBadge,
    offer_badge_type: offerBadgeType,
    custom_offer_text: state.custom_offer_text ?? state.offer_badge?.custom_text,
    price_badge_size: state.price_badge_size ?? state.pricing_container_size ?? state.pricing_container?.size_pct ?? 0,
    mrp_badge_size: state.mrp_badge_size ?? 0,
    offer_badge_size: state.offer_badge_size ?? state.offer_badge?.size_pct ?? 0,
    pricing_container_style: pricingContainerStyle,
    pricing_container_size: pricingContainerSize,
    product_name_font_size: productNameSize,
    override: {
      ...state.override,
      image_scale_pct: imageScale,
    },
    visibility: {
      show_price: state.show_price ?? state.visibility?.show_price ?? true,
      show_mrp_label: showMrp,
      show_offer_badge: showOfferBadge,
    },
    offer_badge: {
      type: offerBadgeType,
      custom_text: state.custom_offer_text ?? state.offer_badge?.custom_text,
      size_pct: state.offer_badge_size ?? state.offer_badge?.size_pct ?? 0,
    },
    pricing_container: {
      style_override: pricingContainerStyle,
      size_pct: pricingContainerSize,
    },
    name_font_size_pct: productNameSize,
  }
}

export function markProductRemoved(state: ProductState, slotIndex = state.slot_index ?? state.positionIndex): ProductState {
  return {
    ...normalizeProductControls(state),
    positionIndex: slotIndex,
    slot_index: slotIndex,
    hidden: false,
    removed_from_flyer: true,
  }
}

function putState(states: ProductState[], nextState: ProductState) {
  const found = states.some((state) => state.productId === nextState.productId)
  return found
    ? states.map((state) => (state.productId === nextState.productId ? nextState : state))
    : [...states, nextState]
}

export function insertProductIntoSlot({ productIds, productStates, productId, slotIndex }: InsertProductIntoSlotInput): SlotActionInput {
  const nextProductIds = [...productIds]
  while (nextProductIds.length <= slotIndex) nextProductIds.push("")
  const previousProductId = nextProductIds[slotIndex]
  const previousState = productStates.find((state) => state.productId === previousProductId)
  const existingNewState = productStates.find((state) => state.productId === productId)
  const preservedLayout = previousState?.layout ?? existingNewState?.layout
  let nextStates = [...productStates]

  if (previousState && previousProductId !== productId) {
    nextStates = putState(nextStates, markProductRemoved(previousState, slotIndex))
  }

  nextProductIds[slotIndex] = productId
  nextStates = putState(nextStates, {
    ...normalizeProductControls(existingNewState ?? baseProductState(productId, slotIndex)),
    productId,
    product_id: productId,
    positionIndex: slotIndex,
    slot_index: slotIndex,
    hidden: false,
    removed_from_flyer: false,
    layout: preservedLayout ?? existingNewState?.layout ?? null,
  })

  return { productIds: nextProductIds, productStates: nextStates }
}

export function swapProductSlots({ productIds, productStates, sourceProductId, targetProductId }: SwapProductSlotsInput): SlotActionInput {
  const sourceIndex = productIds.indexOf(sourceProductId)
  const targetIndex = productIds.indexOf(targetProductId)
  if (sourceIndex < 0 || targetIndex < 0 || sourceIndex === targetIndex) {
    return { productIds, productStates }
  }

  const nextProductIds = [...productIds]
  ;[nextProductIds[sourceIndex], nextProductIds[targetIndex]] = [nextProductIds[targetIndex], nextProductIds[sourceIndex]]

  const sourceState = productStates.find((state) => state.productId === sourceProductId) ?? baseProductState(sourceProductId, sourceIndex)
  const targetState = productStates.find((state) => state.productId === targetProductId) ?? baseProductState(targetProductId, targetIndex)
  let nextStates = [...productStates]

  nextStates = putState(nextStates, {
    ...normalizeProductControls(sourceState),
    positionIndex: targetIndex,
    slot_index: targetIndex,
    layout: targetState.layout ?? sourceState.layout,
  })
  nextStates = putState(nextStates, {
    ...normalizeProductControls(targetState),
    positionIndex: sourceIndex,
    slot_index: sourceIndex,
    layout: sourceState.layout ?? targetState.layout,
  })

  return { productIds: nextProductIds, productStates: nextStates }
}
