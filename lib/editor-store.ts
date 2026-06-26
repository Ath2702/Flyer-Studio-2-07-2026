"use client"

import { create } from "zustand"

import { legacyPriceBadgeStyle, normalizePricingSettings } from "./discount"
import { writeLocalFlyerDraftMetadata, type FlyerSaveOptions } from "./flyer-db"
import { makeDefaultProductState } from "./flyer"
import {
  DEFAULT_QUICK_GRID_LAYOUT_ID,
  getQuickGridLayout,
  isQuickGridLayoutId,
  normalizeQuickLayoutToGridZone,
  validateGridLayout,
  type FlyerGridLayout,
} from "./grid-layouts"
import { isMixedLayout } from "./grid-presets"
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

export type EditorSaveStatus = "unsaved" | "saving" | "saved" | "saved-local" | "failed"

type EditorSaveRequest = FlyerSaveOptions

interface EditorState {
  flyerId: string | null
  title: string
  zones: FlyerZones | null
  currentLanguage: Lang
  paperSize: PaperSize
  isGridEditing: boolean
  isColorEditing: boolean
  activeTool: ActiveTool
  selectedElement: SelectedElement
  products: Product[]
  productStates: ProductState[]
  isDirty: boolean
  saveStatus: EditorSaveStatus
  undoStack: FlyerZones[]
  redoStack: FlyerZones[]
  init: (flyerId: string, zones: FlyerZones, productStates?: ProductState[], title?: string | null) => void
  setTitle: (title: string) => void
  setLanguage: (lang: Lang) => void
  setPaperSize: (paperSize: PaperSize) => void
  setGridEditing: (isGridEditing: boolean) => void
  setColorEditing: (isColorEditing: boolean) => void
  setActiveTool: (tool: ActiveTool) => void
  selectElement: (sel: SelectedElement) => void
  setProducts: (products: Product[]) => void
  setProductStates: (productStates: ProductState[]) => void
  updateProduct: (productId: string, patch: ProductEditPatch) => void
  updateProductState: (productId: string, updater: (state: ProductState) => ProductState) => void
  updateZonesPreview: (updater: (z: FlyerZones) => FlyerZones) => void
  updateZones: (updater: (z: FlyerZones) => FlyerZones, options?: { undoFrom?: FlyerZones | null }) => void
  undo: () => void
  redo: () => void
  save: (options?: EditorSaveRequest) => Promise<boolean>
}

type ProductEditPatch = Partial<Omit<Product, "sale_price" | "regular_price" | "unit">> & {
  sale_price?: number | null
  regular_price?: number | null
  unit?: string | null
}

function flyerZonesStorageKey(flyerId: string) {
  return `shelfsnap_flyer_zones_v1:${flyerId}`
}

function flyerProductStatesStorageKey(flyerId: string) {
  return `shelfsnap_flyer_product_states_v1:${flyerId}`
}

let autosaveTimer: ReturnType<typeof setTimeout> | null = null

function clearAutosaveTimer() {
  if (!autosaveTimer) return
  clearTimeout(autosaveTimer)
  autosaveTimer = null
}

function persistLocalFlyerDraft({
  currentLanguage,
  flyerId,
  productStates,
  title,
  zones,
}: {
  currentLanguage: Lang
  flyerId: string | null
  productStates: ProductState[]
  title: string
  zones: FlyerZones | null
}) {
  if (typeof window === "undefined" || !flyerId || !zones) return false

  try {
    const nextZones = normalizeZones({ ...zones, language: currentLanguage })
    localStorage.setItem(flyerZonesStorageKey(flyerId), JSON.stringify(nextZones))
    localStorage.setItem(flyerProductStatesStorageKey(flyerId), JSON.stringify(productStates))
    writeLocalFlyerDraftMetadata(flyerId, nextZones, "unfinished", title)
    return true
  } catch {
    return false
  }
}

function productGridSlotCount(productGrid: FlyerZones["productGrid"]) {
  return productGrid.productIds.length || productGrid.productCount || 0
}

function hasCompleteCells(layout: FlyerGridLayout, slotCount: number) {
  return slotCount === 0 || layout.cells.length >= slotCount
}

function shouldKeepExplicitTemplateGrid(productGrid: FlyerZones["productGrid"]) {
  return productGrid.gridLayoutType === "uniform_4x3" || isMixedLayout(productGrid.gridLayoutType)
}

function normalizeProductGridLayout(productGrid: FlyerZones["productGrid"]) {
  const slotCount = productGridSlotCount(productGrid)
  const layout = productGrid.grid_layout

  if (layout) {
    if (layout.mode === "freeform") {
      const validation = validateGridLayout(layout)
      if (validation.valid && hasCompleteCells(layout, slotCount)) return layout
      return getQuickGridLayout(DEFAULT_QUICK_GRID_LAYOUT_ID, slotCount)
    }

    if (isQuickGridLayoutId(layout.layout_id)) {
      const normalized = normalizeQuickLayoutToGridZone(layout, slotCount)
      const validation = validateGridLayout(normalized)
      if (validation.valid && hasCompleteCells(normalized, slotCount)) return normalized
      return getQuickGridLayout(DEFAULT_QUICK_GRID_LAYOUT_ID, slotCount)
    }

    const validation = validateGridLayout(layout)
    if (validation.valid && hasCompleteCells(layout, slotCount)) return layout
    return getQuickGridLayout(DEFAULT_QUICK_GRID_LAYOUT_ID, slotCount)
  }

  if (shouldKeepExplicitTemplateGrid(productGrid)) return productGrid.grid_layout
  return getQuickGridLayout(DEFAULT_QUICK_GRID_LAYOUT_ID, slotCount)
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
      productNameBackground: zones.productGrid.productNameBackground || undefined,
      productNameTextColor: zones.productGrid.productNameTextColor || "#111827",
      grid_layout: normalizeProductGridLayout(zones.productGrid),
    },
  }
}

function snapshotKey(zones: FlyerZones | null, productStates: ProductState[], title: string) {
  return JSON.stringify({
    title,
    zones,
    productStates,
  })
}

function markServerDirty(
  set: (patch: Partial<EditorState>) => void,
  get: () => EditorState,
  patch: Partial<EditorState>
) {
  set({ ...patch, isDirty: true })
  const localSaved = persistLocalFlyerDraft(get())
  set({ saveStatus: localSaved ? "unsaved" : "failed" })
  scheduleAutosave(get)
}

function scheduleAutosave(get: () => EditorState) {
  clearAutosaveTimer()
  autosaveTimer = setTimeout(() => {
    autosaveTimer = null
    void get().save({ reason: "autosave" })
  }, 800)
}

export const useEditorStore = create<EditorState>((set, get) => ({
  flyerId: null,
  title: "Untitled flyer",
  zones: null,
  currentLanguage: "en",
  paperSize: "A4",
  isGridEditing: false,
  isColorEditing: false,
  activeTool: "products",
  selectedElement: { type: "none" },
  products: [],
  productStates: [],
  isDirty: false,
  saveStatus: "saved",
  undoStack: [],
  redoStack: [],

  init: (flyerId, zones, productStates = [], title = null) => {
    clearAutosaveTimer()
    const normalizedZones = normalizeZones(zones)
    set({
      flyerId,
      title: title?.trim() || normalizedZones.hero.headline || "Untitled flyer",
      zones: normalizedZones,
      currentLanguage: normalizedZones.language,
      paperSize: "A4",
      isGridEditing: false,
      isColorEditing: false,
      productStates,
      isDirty: false,
      saveStatus: "saved",
      undoStack: [],
      redoStack: [],
      selectedElement: { type: "none" },
    })
  },

  setTitle: (title) => {
    markServerDirty(set, get, { title })
  },

  setLanguage: (lang) => {
    markServerDirty(set, get, { currentLanguage: lang })
  },

  setPaperSize: (paperSize) => {
    markServerDirty(set, get, { paperSize })
  },

  setGridEditing: (isGridEditing) => set(isGridEditing ? { isGridEditing, isColorEditing: false } : { isGridEditing }),

  setColorEditing: (isColorEditing) => set(isColorEditing ? { isColorEditing, isGridEditing: false } : { isColorEditing }),

  setActiveTool: (tool) => set(tool === "colors" ? { activeTool: tool } : { activeTool: tool, isColorEditing: false }),

  selectElement: (sel) => {
    const current = get()
    const tool: ActiveTool =
      current.isColorEditing && current.activeTool === "colors"
        ? "colors"
        : sel.type === "hero"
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
                  : current.activeTool

    set({ selectedElement: sel, activeTool: tool })
  },

  setProducts: (products) => set({ products }),

  setProductStates: (productStates) => {
    markServerDirty(set, get, { productStates })
  },

  updateProductState: (productId, updater) => {
    const current = get().productStates
    const existing = current.find((state) => state.productId === productId) ?? makeDefaultProductState(productId, current.length)
    const nextState = updater(existing)
    const found = current.some((state) => state.productId === productId)
    markServerDirty(set, get, {
      productStates: found ? current.map((state) => (state.productId === productId ? nextState : state)) : [...current, nextState],
    })
  },

  updateProduct: (productId, patch) => {
    get().updateProductState(productId, (state) => {
      const override = { ...state.override }

      if ("name" in patch) override.name = patch.name
      if ("sale_price" in patch) override.sale_price = patch.sale_price
      if ("regular_price" in patch) override.regular_price = patch.regular_price
      if ("unit" in patch) override.unit = patch.unit ?? undefined
      if ("image_url" in patch) override.image_url = patch.image_url ?? undefined

      return { ...state, override }
    })
  },

  updateZonesPreview: (updater) => {
    const cur = get().zones
    if (!cur) return

    set({ zones: normalizeZones(updater(cur)) })
  },

  updateZones: (updater, options) => {
    const cur = get().zones
    if (!cur) return

    const next = normalizeZones(updater(cur))
    markServerDirty(set, get, {
      zones: next,
      undoStack: [...get().undoStack, options?.undoFrom ?? cur].slice(-50),
      redoStack: [],
    })
  },

  undo: () => {
    const { undoStack, zones } = get()
    if (undoStack.length === 0 || !zones) return

    const prev = undoStack[undoStack.length - 1]
    markServerDirty(set, get, {
      zones: prev,
      undoStack: undoStack.slice(0, -1),
      redoStack: [...get().redoStack, zones],
    })
  },

  redo: () => {
    const { redoStack, zones } = get()
    if (redoStack.length === 0 || !zones) return

    const next = redoStack[redoStack.length - 1]
    markServerDirty(set, get, {
      zones: next,
      redoStack: redoStack.slice(0, -1),
      undoStack: [...get().undoStack, zones],
    })
  },

  save: async (options = {}) => {
    clearAutosaveTimer()
    const { currentLanguage, flyerId, productStates, title, zones } = get()
    if (!flyerId || !zones) return false

    const nextZones = normalizeZones({ ...zones, language: currentLanguage })
    const savedSnapshotKey = snapshotKey(nextZones, productStates, title)
    set({ saveStatus: "saving" })

    // The local draft is a best-effort cache. A full localStorage quota must NOT
    // abort the remote save; otherwise basket product_states never reach the
    // flyer row and are lost on refresh. Try local, but always attempt remote.
    let localOk = true
    try {
      localStorage.setItem(flyerZonesStorageKey(flyerId), JSON.stringify(nextZones))
      localStorage.setItem(flyerProductStatesStorageKey(flyerId), JSON.stringify(productStates))
      writeLocalFlyerDraftMetadata(flyerId, nextZones, "unfinished", title)
    } catch {
      localOk = false
    }
    set({ zones: nextZones })

    try {
      const { saveFlyerToSupabase } = await import("./flyer-db")
      const remoteSaved = await saveFlyerToSupabase(flyerId, nextZones, productStates, {
        ...options,
        title,
        reason: options.reason ?? "manual",
      })
      const current = get()
      if (current.flyerId === flyerId && snapshotKey(current.zones, current.productStates, current.title) === savedSnapshotKey) {
        // Remote is the source of truth for reload. If remote succeeded we are
        // fully saved even when the local cache write failed.
        set(remoteSaved ? { isDirty: false, saveStatus: "saved" } : { isDirty: true, saveStatus: localOk ? "saved-local" : "failed" })
      }
      return remoteSaved
    } catch {
      const current = get()
      if (current.flyerId === flyerId) {
        set({ isDirty: true, saveStatus: localOk ? "saved-local" : "failed" })
      }
      return false
    }
  },
}))
