import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { beforeEach, describe, expect, it } from "vitest"

import { useEditorStore, type ActiveTool } from "@/lib/editor-store"
import { sampleTemplates } from "@/lib/sample-templates"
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
    expect(sampleTemplates).toHaveLength(19)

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
})
