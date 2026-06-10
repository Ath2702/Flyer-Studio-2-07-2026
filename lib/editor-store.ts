"use client"

import { create } from "zustand"

import { legacyPriceBadgeStyle, normalizePricingSettings } from "./discount"
import { makeDefaultProductState } from "./flyer"
import { normalizeDateContainerSettings } from "./hero-date"
import { getStoreProfile } from "./store-profile"
import type { Lang, PaperSize } from "./types"
import type { FlyerZones, Product, ProductState } from "./types"

export type ActiveTool =
  | "templates"
  | "products"
  | "images"
  | "text"
  | "colors"
  | "grid"
  | "store"
  | "export"

export type SelectedElement =
  | { type: "none" }
  | { type: "hero" }
  | { type: "grid" }
  | { type: "product"; productId: string }
  | { type: "footer" }
  | { type: "text"; elementId: string }
  | { type: "image"; elementId: string }

interface EditorState {
  flyerId: string | null
  zones: FlyerZones | null
  currentLanguage: Lang
  paperSize: PaperSize
  isGridEditing: boolean
  activeTool: ActiveTool
  selectedElement: SelectedElement
  products: Product[]
  productStates: ProductState[]
  isDirty: boolean
  undoStack: FlyerZones[]
  redoStack: FlyerZones[]
  init: (flyerId: string, zones: FlyerZones, productStates?: ProductState[]) => void
  setLanguage: (lang: Lang) => void
  setPaperSize: (paperSize: PaperSize) => void
  setGridEditing: (isGridEditing: boolean) => void
  setActiveTool: (tool: ActiveTool) => void
  selectElement: (sel: SelectedElement) => void
  setProducts: (products: Product[]) => void
  setProductStates: (productStates: ProductState[]) => void
  updateProduct: (productId: string, patch: Partial<Product>) => void
  updateProductState: (productId: string, updater: (state: ProductState) => ProductState) => void
  updateZones: (updater: (z: FlyerZones) => FlyerZones) => void
  undo: () => void
  redo: () => void
  save: () => void
}

function normalizeZones(zones: FlyerZones): FlyerZones {
  const pricingSettings = normalizePricingSettings(zones.pricing_settings, zones.productGrid)
  const dateContainer = normalizeDateContainerSettings(zones.hero.date_container, {
    show_date_badge: zones.hero.show_date_badge,
    dateBadgeVisible: zones.hero.dateBadgeVisible,
    offerDate: zones.hero.offerDate,
    dateBadgeColor: zones.hero.dateBadgeColor,
  })

  return {
    ...zones,
    language: zones.language ?? getStoreProfile().default_language ?? "en",
    copyOverrides: zones.copyOverrides ?? {},
    pricing_settings: pricingSettings,
    hero: {
      ...zones.hero,
      show_date_badge: dateContainer.enabled,
      dateBadgeVisible: dateContainer.enabled,
      offerDate: dateContainer.text || zones.hero.offerDate,
      dateBadgeColor: dateContainer.background_color,
      date_container: dateContainer,
    },
    productGrid: {
      ...zones.productGrid,
      showMRP: pricingSettings.show_mrp,
      showDiscount: pricingSettings.show_offer_badge,
      priceBadgeStyle: legacyPriceBadgeStyle(pricingSettings.price_tag_style),
      priceBadgeColor: pricingSettings.price_badge_color,
      discountBadgeBg: pricingSettings.offer_badge_color,
      priceBadgeSize: pricingSettings.price_badge_size,
      cardHeightScale: zones.productGrid.cardHeightScale ?? 1,
    },
  }
}

export const useEditorStore = create<EditorState>((set, get) => ({
  flyerId: null,
  zones: null,
  currentLanguage: "en",
  paperSize: "A4",
  isGridEditing: false,
  activeTool: "products",
  selectedElement: { type: "none" },
  products: [],
  productStates: [],
  isDirty: false,
  undoStack: [],
  redoStack: [],

  init: (flyerId, zones, productStates = []) => {
    const normalizedZones = normalizeZones(zones)
    set({
      flyerId,
      zones: normalizedZones,
      currentLanguage: normalizedZones.language,
      paperSize: "A4",
      isGridEditing: false,
      productStates,
      isDirty: false,
      undoStack: [],
      redoStack: [],
      selectedElement: { type: "none" },
    })
  },

  setLanguage: (lang) => set({ currentLanguage: lang }),

  setPaperSize: (paperSize) => set({ paperSize, isDirty: true }),

  setGridEditing: (isGridEditing) => set({ isGridEditing }),

  setActiveTool: (tool) => set({ activeTool: tool }),

  selectElement: (sel) => {
    const tool: ActiveTool =
      sel.type === "hero"
        ? "images"
        : sel.type === "product"
          ? "products"
          : sel.type === "grid"
            ? "grid"
            : sel.type === "footer"
              ? "store"
              : sel.type === "text"
                ? "text"
                : sel.type === "image"
                  ? "images"
                  : get().activeTool

    set({ selectedElement: sel, activeTool: tool })
  },

  setProducts: (products) => set({ products }),

  setProductStates: (productStates) => set({ productStates, isDirty: true }),

  updateProductState: (productId, updater) => {
    const current = get().productStates
    const existing = current.find((state) => state.productId === productId) ?? makeDefaultProductState(productId, current.length)
    const nextState = updater(existing)
    const found = current.some((state) => state.productId === productId)
    set({
      productStates: found ? current.map((state) => (state.productId === productId ? nextState : state)) : [...current, nextState],
      isDirty: true,
    })
  },

  updateProduct: (productId, patch) => {
    get().updateProductState(productId, (state) => {
      const override = { ...state.override }

      if ("name" in patch) override.name = patch.name
      if ("sale_price" in patch) override.sale_price = patch.sale_price
      if ("regular_price" in patch) override.regular_price = patch.regular_price ?? undefined
      if ("unit" in patch) override.unit = patch.unit ?? undefined
      if ("image_url" in patch) override.image_url = patch.image_url ?? undefined

      return { ...state, override }
    })
  },

  updateZones: (updater) => {
    const cur = get().zones
    if (!cur) return

    const next = normalizeZones(updater(cur))
    set({
      zones: next,
      isDirty: true,
      undoStack: [...get().undoStack, cur].slice(-50),
      redoStack: [],
    })
  },

  undo: () => {
    const { undoStack, zones } = get()
    if (undoStack.length === 0 || !zones) return

    const prev = undoStack[undoStack.length - 1]
    set({
      zones: prev,
      undoStack: undoStack.slice(0, -1),
      redoStack: [...get().redoStack, zones],
      isDirty: true,
    })
  },

  redo: () => {
    const { redoStack, zones } = get()
    if (redoStack.length === 0 || !zones) return

    const next = redoStack[redoStack.length - 1]
    set({
      zones: next,
      redoStack: redoStack.slice(0, -1),
      undoStack: [...get().undoStack, zones],
      isDirty: true,
    })
  },

  save: () => {
    const { currentLanguage, flyerId, productStates, zones } = get()
    if (!flyerId || !zones) return

    const nextZones = normalizeZones({ ...zones, language: currentLanguage })
    localStorage.setItem(`shelfsnap_flyer_zones_v1:${flyerId}`, JSON.stringify(nextZones))
    localStorage.setItem(`shelfsnap_flyer_product_states_v1:${flyerId}`, JSON.stringify(productStates))
    set({ zones: nextZones, isDirty: false })

    void import("./flyer-db").then(({ saveFlyerToSupabase }) =>
      saveFlyerToSupabase(flyerId, nextZones, productStates)
    ).catch(() => {})
  },
}))
