import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { beforeEach, describe, expect, it } from "vitest"

import { __flyerEditorShellTestUtils } from "@/components/editor/FlyerEditorShell"
import { useEditorStore, type ActiveTool } from "@/lib/editor-store"
import { normalizePricingSettings } from "@/lib/discount"
import { sampleTemplates, SUPABASE_TEMPLATES_CACHE_KEY } from "@/lib/sample-templates"
import { applyProductImageOverride, resetProductImageOverride } from "@/lib/normalize-product-state"
import type { ProductState } from "@/lib/types"

const tools: ActiveTool[] = ["templates", "products", "images", "text", "colors", "grid", "store", "export"]

function freshZones() {
  return JSON.parse(JSON.stringify(sampleTemplates[0].defaultZones))
}

function source(...segments: string[]) {
  return readFileSync(join(process.cwd(), ...segments), "utf8")
}

describe("strategic flyer editor rebuild", () => {
  beforeEach(() => {
    localStorage.clear()
    useEditorStore.getState().init("test-flyer", freshZones())
  })

  it("adds zone defaults to every sample template", () => {
    expect(sampleTemplates).toHaveLength(34)

    for (const template of sampleTemplates) {
      expect(template.defaultZones.hero.headline).toBe(template.title)
      expect(template.defaultZones.hero.backgroundImage).toBe(template.hero_image_url)
      expect(template.defaultZones.productGrid.productCount).toBe(template.product_slots)
      expect(template.defaultZones.footer.logoVisible).toBe(true)
    }
  })

  it("auto-routes canvas selections while empty selection preserves the current tool", () => {
    const store = useEditorStore.getState()

    store.selectElement({ type: "hero" })
    expect(useEditorStore.getState().activeTool).toBe("images")

    useEditorStore.getState().selectElement({ type: "product", productId: "prod-fresh-tomato" })
    expect(useEditorStore.getState().activeTool).toBe("products")

    useEditorStore.getState().selectElement({ type: "grid" })
    expect(useEditorStore.getState().activeTool).toBe("grid")

    useEditorStore.getState().setActiveTool("colors")
    useEditorStore.getState().selectElement({ type: "none" })
    expect(useEditorStore.getState().activeTool).toBe("colors")
  })

  it("keeps editor product edits in flyer product state instead of mutating inventory products", () => {
    const productState: ProductState = {
      productId: "prod-fresh-tomato",
      positionIndex: 0,
      override: { image_scale_pct: 100 },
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

    useEditorStore.getState().setProducts([
      {
        id: "prod-fresh-tomato",
        name: "Fresh Tomato",
        sale_price: 45,
        regular_price: 60,
        unit: "1 kg",
        image_url: "inventory-tomato",
      },
    ])
    useEditorStore.getState().setProductStates([productState])

    useEditorStore.getState().updateProduct("prod-fresh-tomato", {
      name: "Flyer Tomato",
      sale_price: 39,
      image_url: "flyer-image",
    })

    expect(useEditorStore.getState().products[0]).toMatchObject({
      name: "Fresh Tomato",
      sale_price: 45,
      image_url: "inventory-tomato",
    })
    expect(useEditorStore.getState().productStates[0].override).toMatchObject({
      name: "Flyer Tomato",
      sale_price: 39,
      image_url: "flyer-image",
    })
  })

  it("persists flyer-specific product image overrides and can reset them to inventory images", () => {
    const productId = "prod-fresh-tomato"
    const baseState = useEditorStore.getState().productStates.find((state) => state.productId === productId) ?? ({
      productId,
      positionIndex: 0,
      override: {},
    } as ProductState)

    useEditorStore.getState().updateProductState(productId, (state) => applyProductImageOverride(state, "flyer-specific-image"))
    useEditorStore.getState().save()

    const persisted = JSON.parse(localStorage.getItem("shelfsnap_flyer_product_states_v1:test-flyer") ?? "[]") as ProductState[]
    expect(persisted.find((state) => state.productId === productId)?.custom_image_url).toBe("flyer-specific-image")

    useEditorStore.getState().updateProductState(productId, resetProductImageOverride)
    const reset = useEditorStore.getState().productStates.find((state) => state.productId === productId) ?? baseState

    expect(reset.custom_image_url).toBeNull()
    expect(reset.image_url).toBeNull()
    expect(reset.override.custom_image_url).toBeUndefined()
    expect(reset.override.image_url).toBeUndefined()
  })

  it("keeps pricing size edits recoverable through the local flyer draft", () => {
    useEditorStore.getState().updateZones((zones) => ({
      ...zones,
      pricing_settings: {
        ...normalizePricingSettings(zones.pricing_settings, zones.productGrid),
        price_badge_size: -15,
        mrp_badge_size: 10,
        offer_badge_size: 25,
      },
    }))

    const persisted = JSON.parse(localStorage.getItem("shelfsnap_flyer_zones_v1:test-flyer") ?? "{}")
    expect(persisted.pricing_settings).toMatchObject({
      price_badge_size: -15,
      mrp_badge_size: 10,
      offer_badge_size: 25,
    })
    expect(useEditorStore.getState().isDirty).toBe(true)
  })

  it("keeps product name and price edits recoverable through the local flyer draft", () => {
    const productId = "prod-fresh-tomato"

    useEditorStore.getState().updateProduct(productId, {
      name: "Draft Tomato",
      sale_price: 38,
      regular_price: 52,
    })

    const persisted = JSON.parse(localStorage.getItem("shelfsnap_flyer_product_states_v1:test-flyer") ?? "[]") as ProductState[]
    expect(persisted.find((state) => state.productId === productId)?.override).toMatchObject({
      name: "Draft Tomato",
      sale_price: 38,
      regular_price: 52,
    })
    expect(useEditorStore.getState().saveStatus).toBe("unsaved")
  })

  it("reconciles stored template-managed hero URLs to the current template hero", () => {
    const zones = freshZones()
    zones.hero.backgroundImage = "/templates/hero/weekend-big-deals.png"

    const reconciled = __flyerEditorShellTestUtils.reconcileTemplateHeroImage(zones, "https://proj.supabase.co/storage/v1/object/public/header-images/weekend-v2.png")

    expect(reconciled.hero.backgroundImage).toBe("https://proj.supabase.co/storage/v1/object/public/header-images/weekend-v2.png")
  })

  it("restores the selected template hero when a stale draft has no hero image", () => {
    const zones = freshZones()
    zones.hero.backgroundImage = null

    const reconciled = __flyerEditorShellTestUtils.reconcileTemplateHeroImage(zones, "https://proj.supabase.co/storage/v1/object/public/header-images/daily-staples-v2.png")

    expect(reconciled.hero.backgroundImage).toBe("https://proj.supabase.co/storage/v1/object/public/header-images/daily-staples-v2.png")
  })

  it("does not overwrite a user-uploaded hero while reconciling template defaults", () => {
    const zones = freshZones()
    zones.hero.backgroundImage = "data:image/jpeg;base64,user-uploaded-hero"

    const reconciled = __flyerEditorShellTestUtils.reconcileTemplateHeroImage(zones, "https://proj.supabase.co/storage/v1/object/public/header-images/weekend-v2.png")

    expect(reconciled.hero.backgroundImage).toBe("data:image/jpeg;base64,user-uploaded-hero")
  })

  it("reads the selected Supabase hero from the cached template row before local fallback", () => {
    localStorage.setItem(
      SUPABASE_TEMPLATES_CACHE_KEY,
      JSON.stringify([
        {
          slug: "daily-staples-super-sale",
          hero_image_url: "https://proj.supabase.co/storage/v1/object/public/header-images/daily-staples-super-sale.png",
          preview_image_url: "https://proj.supabase.co/storage/v1/object/public/header-images/daily-staples-preview.png",
          is_published: true,
        },
      ])
    )

    expect(__flyerEditorShellTestUtils.readCachedSupabaseTemplateHeroUrl("daily-staples-super-sale")).toBe(
      "https://proj.supabase.co/storage/v1/object/public/header-images/daily-staples-super-sale.png"
    )
  })

  it("caches AI Lab handoff payloads so later hydration does not fall back to a template", () => {
    const zones = freshZones()
    zones.hero.headline = "AI Lab headline"
    zones.productGrid.productIds = ["ai-product-1"]
    const payload = {
      zones,
      productStates: [useEditorStore.getState().productStates[0]],
      products: [
        {
          id: "ai-product-1",
          name: "AI Product",
          sale_price: 99,
          regular_price: 129,
          unit: "1 kg",
          image_url: null,
        },
      ],
    }

    __flyerEditorShellTestUtils.persistAILabStudioPayload("ai-test-flyer", payload)

    const cached = __flyerEditorShellTestUtils.readCachedAILabStudioPayload("ai-test-flyer")
    expect(cached?.zones.hero.headline).toBe("AI Lab headline")
    expect(cached?.products?.[0].name).toBe("AI Product")
  })

  it("prefers edited local AI flyer colors over a stale handoff payload on reload", async () => {
    const originalZones = freshZones()
    originalZones.templateSlug = "ai-lab-generated"
    originalZones.productGrid.productAreaBackground = "#FCE7F3"
    originalZones.productGrid.cardBackground = "#FFF7ED"

    const editedZones = freshZones()
    editedZones.templateSlug = "ai-lab-generated"
    editedZones.productGrid.productAreaBackground = "#ECFDF5"
    editedZones.productGrid.cardBackground = "#FEFCE8"
    editedZones.productGrid.globalCardBackground = "#FEFCE8"
    editedZones.pricing_settings = {
      ...normalizePricingSettings(editedZones.pricing_settings, editedZones.productGrid),
      price_badge_color: "#2563EB",
    }
    editedZones.footer.backgroundColor = "#134E4A"

    const states = [useEditorStore.getState().productStates[0]]
    localStorage.setItem("shelfsnap_flyer_zones_v1:ai-palette-reload", JSON.stringify(editedZones))
    localStorage.setItem("shelfsnap_flyer_product_states_v1:ai-palette-reload", JSON.stringify(states))
    sessionStorage.setItem("ai_lab_flyer_ai-palette-reload", JSON.stringify({ zones: originalZones, productStates: states }))

    const payload = await __flyerEditorShellTestUtils.readAILabStudioPayload("ai-palette-reload")

    expect(payload?.zones.productGrid.productAreaBackground).toBe("#ECFDF5")
    expect(payload?.zones.productGrid.cardBackground).toBe("#FEFCE8")
    expect(payload?.zones.pricing_settings?.price_badge_color).toBe("#2563EB")
    expect(payload?.zones.footer.backgroundColor).toBe("#134E4A")
  })

  it("detects a local flyer draft so remote hydration cannot overwrite recovery state", () => {
    expect(__flyerEditorShellTestUtils.hasStoredLocalDraft("test-flyer")).toBe(false)

    localStorage.setItem("shelfsnap_flyer_zones_v1:test-flyer", JSON.stringify(freshZones()))

    expect(__flyerEditorShellTestUtils.hasStoredLocalDraft("test-flyer")).toBe(true)
  })

  it("opens templates fresh but resumes saved (UUID) flyers", () => {
    const { shouldOpenTemplateFresh } = __flyerEditorShellTestUtils
    const templateSlug = sampleTemplates[0].slug
    const flyerUuid = "11111111-1111-4111-8111-111111111111"

    // Templates / demo are starting points → always fresh.
    expect(shouldOpenTemplateFresh(templateSlug, false)).toBe(true)
    expect(shouldOpenTemplateFresh("demo-flyer", false)).toBe(true)
    // Real saved flyers resume their draft (unless an explicit refresh is forced).
    expect(shouldOpenTemplateFresh(flyerUuid, false)).toBe(false)
    expect(shouldOpenTemplateFresh(flyerUuid, true)).toBe(true)
  })

  it("ignores a stale localStorage draft when a template is opened fresh", () => {
    const { normalizeZones } = __flyerEditorShellTestUtils
    const templateSlug = sampleTemplates[0].slug
    const editedHeadline = "PREVIOUS SESSION EDIT"
    const staleBasketProductId = "basket-stale-cross-account-product"
    const edited = freshZones()
    edited.hero.headline = editedHeadline
    localStorage.setItem(`shelfsnap_flyer_zones_v1:${templateSlug}`, JSON.stringify(edited))
    localStorage.setItem(
      `shelfsnap_flyer_product_states_v1:${templateSlug}`,
      JSON.stringify([
        {
          productId: staleBasketProductId,
          positionIndex: 0,
          override: { name: "Previous account basket product" },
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
        } satisfies ProductState,
      ])
    )

    // Fresh open (ignoreLocalStorage) → template default headline, not the edit.
    const fresh = normalizeZones(templateSlug, true)
    expect(fresh.zones.hero.headline).not.toBe(editedHeadline)
    expect(fresh.zones.hero.headline).toBe(sampleTemplates[0].defaultZones.hero.headline)
    expect(fresh.productStates.map((state) => state.productId)).not.toContain(staleBasketProductId)
    expect(fresh.zones.productGrid.productIds).not.toContain(staleBasketProductId)

    // Resume path (ignoreLocalStorage = false) still honours a stored draft.
    const resumed = normalizeZones(templateSlug, false)
    expect(resumed.zones.hero.headline).toBe(editedHeadline)
    expect(resumed.productStates.map((state) => state.productId)).toEqual([staleBasketProductId])
  })

  it("does not let local draft detection or template refetch block saved flyer-id hydration", () => {
    const shell = source("components", "editor", "FlyerEditorShell.tsx")

    expect(shell).not.toContain("if (hasStoredLocalDraft(flyerId)) return")
    expect(shell).toContain("if (!looksLikeFlyerUuid(flyerId))")
    expect(shell).toContain("fetchSupabaseTemplates().then(() => {")
  })

  it("routes exactly one right-panel editor for each sidebar tool", () => {
    const rightPanel = source("components", "editor", "RightPanel.tsx")

    expect(rightPanel).toContain("switch (activeTool)")

    for (const tool of tools) {
      expect(rightPanel).toContain(`case "${tool}"`)
      expect(source("components", "editor", "panels", `${tool === "templates" ? "TemplatePicker" : tool === "products" ? "ProductsEditor" : tool === "images" ? "ImageEditor" : tool === "text" ? "TextEditor" : tool === "colors" ? "ColorEditor" : tool === "grid" ? "GridEditor" : tool === "store" ? "StoreEditor" : "ExportPanel"}.tsx`)).toContain(`data-editor-panel="${tool}"`)
    }
  })

  it("wires the studio route to the new shell and ships the zones migration", () => {
    expect(source("app", "(app)", "studio", "[flyerId]", "page.tsx")).toContain("FlyerEditorShell")
    expect(existsSync(join(process.cwd(), "supabase", "migrations", "2026_06_add_flyer_zones.sql"))).toBe(true)
    expect(source("supabase", "migrations", "2026_06_add_flyer_zones.sql")).toContain("ADD COLUMN IF NOT EXISTS zones jsonb")
  })

  it("rehydrates template drafts after the Supabase template catalog fetch resolves", () => {
    const shell = source("components", "editor", "FlyerEditorShell.tsx")

    expect(shell).toContain("fetchSupabaseTemplates().then(() => {")
    expect(shell).toContain("if (!looksLikeFlyerUuid(flyerId) && !useEditorStore.getState().isDirty && !hasStoredLocalDraft(flyerId)) void hydrate(true)")
  })

  it("does not wire storage events directly to full editor hydration", () => {
    const shell = source("components", "editor", "FlyerEditorShell.tsx")

    expect(shell).not.toContain('window.addEventListener("storage", refreshTemplateDraft)')
    expect(shell).toContain("This flyer was updated in another tab. Reload?")
    expect(shell).toContain("Keep editing")
  })

  it("classifies only the active flyer storage keys as cross-tab editor updates", () => {
    const utils = __flyerEditorShellTestUtils as typeof __flyerEditorShellTestUtils & {
      isCurrentFlyerStorageEvent?: (flyerId: string, key: string | null) => boolean
    }

    expect(utils.isCurrentFlyerStorageEvent?.("flyer-1", "shelfsnap_flyer_zones_v1:flyer-1")).toBe(true)
    expect(utils.isCurrentFlyerStorageEvent?.("flyer-1", "shelfsnap_flyer_product_states_v1:flyer-1")).toBe(true)
    expect(utils.isCurrentFlyerStorageEvent?.("flyer-1", "shelfsnap_flyer_zones_v1:flyer-2")).toBe(false)
    expect(utils.isCurrentFlyerStorageEvent?.("flyer-1", "shelfsnap_inventory_products_v1")).toBe(false)
    expect(utils.isCurrentFlyerStorageEvent?.("flyer-1", null)).toBe(false)
  })
})
