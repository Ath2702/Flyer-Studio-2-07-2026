import { beforeEach, describe, expect, it, vi } from "vitest"

import {
  listUserFlyers,
  recordFlyerExportMetadata,
  saveFlyerToSupabase,
} from "@/lib/flyer-db"
import { sampleTemplates } from "@/lib/sample-templates"
import type { FlyerZones, ProductState } from "@/lib/types"

const supabaseMock = vi.hoisted(() => ({
  getBrowserSupabase: vi.fn(),
}))

vi.mock("@/lib/supabase/client", () => ({
  getBrowserSupabase: supabaseMock.getBrowserSupabase,
}))

function cloneZones(): FlyerZones {
  const zones = JSON.parse(JSON.stringify(sampleTemplates[0].defaultZones)) as FlyerZones
  zones.templateSlug = "weekend-big-deals"
  zones.language = "mr"
  zones.hero.headline = "Weekend Draft"
  zones.hero.backgroundImage = "/templates/hero/weekend-big-deals.png"
  zones.productGrid.productIds = ["prod-fresh-tomato", "prod-onion"]
  zones.productGrid.productCount = 2
  zones.productGrid.grid_layout = {
    mode: "quick_layout",
    layout_id: "uniform-grid",
    columns: 2,
    rows: 1,
    cells: [
      { slot_index: 0, x: 0, y: 0, w: 100, h: 100 },
      { slot_index: 1, x: 100, y: 0, w: 100, h: 100 },
    ],
    updated_at: "2026-06-14T08:00:00.000Z",
  }
  return zones
}

function productStates(count = 2): ProductState[] {
  return Array.from({ length: count }, (_, index) => ({
    productId: `prod-${index + 1}`,
    product_id: `prod-${index + 1}`,
    positionIndex: index,
    slot_index: index,
    hidden: false,
    removed_from_flyer: false,
    override: {},
  } as ProductState))
}

describe("flyer database and local history helpers", () => {
  beforeEach(() => {
    localStorage.clear()
    supabaseMock.getBrowserSupabase.mockReset()
    supabaseMock.getBrowserSupabase.mockReturnValue(null)
  })

  it("lists local flyer drafts when Supabase is unavailable", async () => {
    localStorage.setItem("shelfsnap_flyer_zones_v1:local-weekend", JSON.stringify(cloneZones()))
    localStorage.setItem(
      "shelfsnap_flyer_product_states_v1:local-weekend",
      JSON.stringify([{ productId: "prod-fresh-tomato", positionIndex: 0 }] satisfies Partial<ProductState>[])
    )

    const flyers = await listUserFlyers()

    expect(flyers).toHaveLength(1)
    expect(flyers[0]).toMatchObject({
      id: "local-weekend",
      title: "Weekend Draft",
      status: "unfinished",
      template_name: "Weekend Big Deals",
      template_slug: "weekend-big-deals",
      language: "mr",
      source: "local",
    })
  })

  it("merges remote flyer records with local-only drafts without duplicating the same flyer", async () => {
    localStorage.setItem("shelfsnap_flyer_zones_v1:remote-1", JSON.stringify(cloneZones()))
    localStorage.setItem("shelfsnap_flyer_zones_v1:local-only", JSON.stringify(cloneZones()))

    const flyersQuery = {
      select: vi.fn(() => flyersQuery),
      eq: vi.fn(() => flyersQuery),
      limit: vi.fn(() => flyersQuery),
      order: vi.fn(async () => ({
        data: [
          {
            id: "remote-1",
            title: "Remote Saved",
            status: "saved",
            created_at: "2026-06-13T08:00:00.000Z",
            updated_at: "2026-06-14T09:00:00.000Z",
            template_id: "template-1",
            language: "en",
            png_url: null,
            pdf_url: null,
            last_downloaded_at: null,
            last_shared_at: null,
            last_export_format: null,
            templates: { name: "Weekend Big Deals", slug: "weekend-big-deals", preview_image_url: "/remote.png" },
          },
        ],
      })),
    }
    const storeQuery = {
      select: vi.fn(() => storeQuery),
      eq: vi.fn(() => storeQuery),
      maybeSingle: vi.fn(async () => ({ data: { id: "store-1" } })),
    }
    const supabase = {
      auth: { getUser: vi.fn(async () => ({ data: { user: { id: "user-1" } } })) },
      from: vi.fn((table: string) => {
        if (table === "stores") return storeQuery
        if (table === "flyers") return flyersQuery
        throw new Error(`Unexpected table ${table}`)
      }),
    }
    supabaseMock.getBrowserSupabase.mockReturnValue(supabase)

    const flyers = await listUserFlyers()

    expect(flyers.map((flyer) => flyer.id)).toEqual(["remote-1", "local-only"])
    expect(flyers[0]).toMatchObject({ title: "Remote Saved", source: "remote" })
    expect(flyers[1]).toMatchObject({ status: "unfinished", source: "local" })
  })

  it("falls back to existing flyer columns if export metadata columns are not migrated yet", async () => {
    const fullQuery = {
      select: vi.fn(() => fullQuery),
      eq: vi.fn(() => fullQuery),
      limit: vi.fn(() => fullQuery),
      order: vi.fn(async () => ({ data: null, error: { message: "column last_exported_at does not exist" } })),
    }
    const fallbackQuery = {
      select: vi.fn(() => fallbackQuery),
      eq: vi.fn(() => fallbackQuery),
      limit: vi.fn(() => fallbackQuery),
      order: vi.fn(async () => ({
        data: [
          {
            id: "remote-legacy",
            title: "Legacy Remote",
            status: "draft",
            created_at: "2026-06-13T08:00:00.000Z",
            updated_at: "2026-06-14T09:00:00.000Z",
            template_id: "template-1",
            language: "en",
            header_image_url: null,
            png_url: null,
            pdf_url: null,
            zones: null,
            templates: { name: "Weekend Big Deals", slug: "weekend-big-deals", preview_image_url: "/remote.png" },
          },
        ],
        error: null,
      })),
    }
    const storeQuery = {
      select: vi.fn(() => storeQuery),
      eq: vi.fn(() => storeQuery),
      maybeSingle: vi.fn(async () => ({ data: { id: "store-1" } })),
    }
    const supabase = {
      auth: { getUser: vi.fn(async () => ({ data: { user: { id: "user-1" } } })) },
      from: vi.fn((table: string) => {
        if (table === "stores") return storeQuery
        if (table === "flyers") return supabase.from.mock.calls.filter(([name]) => name === "flyers").length === 1 ? fullQuery : fallbackQuery
        throw new Error(`Unexpected table ${table}`)
      }),
    }
    supabaseMock.getBrowserSupabase.mockReturnValue(supabase)

    const flyers = await listUserFlyers()

    expect(flyers).toHaveLength(1)
    expect(flyers[0]).toMatchObject({
      id: "remote-legacy",
      status: "unfinished",
      template_name: "Weekend Big Deals",
      source: "remote",
    })
    expect(fallbackQuery.order).toHaveBeenCalled()
  })

  it("marks local exports as downloaded without requiring a database row", async () => {
    localStorage.setItem("shelfsnap_flyer_zones_v1:local-weekend", JSON.stringify(cloneZones()))

    const recorded = await recordFlyerExportMetadata("local-weekend", { action: "downloaded", format: "png" })
    const flyers = await listUserFlyers()

    expect(recorded).toBe(true)
    expect(flyers[0]).toMatchObject({
      id: "local-weekend",
      status: "downloaded",
      last_export_format: "png",
    })
    expect(flyers[0].last_downloaded_at).toEqual(expect.any(String))
  })

  it("updates existing flyer rows with saved status while preserving export metadata fields for export actions", async () => {
    const update = vi.fn(() => ({ eq: vi.fn(async () => ({ error: null })) }))
    const supabase = { from: vi.fn(() => ({ update })) }
    supabaseMock.getBrowserSupabase.mockReturnValue(supabase)

    const states = productStates(2)
    const saved = await saveFlyerToSupabase("11111111-1111-4111-8111-111111111111", cloneZones(), states)

    expect(saved).toBe(true)
    expect(update).toHaveBeenCalledWith(expect.objectContaining({
      status: "saved",
      product_states: states,
      grid_layout: expect.objectContaining({ layout_id: "uniform-grid" }),
      header_image_url: "/templates/hero/weekend-big-deals.png",
      updated_at: expect.any(String),
    }))
  })

  it("manual save can persist a full server snapshot and create a flyer version", async () => {
    const updateEq = vi.fn(async () => ({ error: null }))
    const update = vi.fn(() => ({ eq: updateEq }))
    const insert = vi.fn(async () => ({ error: null }))
    const supabase = {
      from: vi.fn((table: string) => {
        if (table === "flyers") return { update }
        if (table === "flyer_versions") return { insert }
        throw new Error(`Unexpected table ${table}`)
      }),
    }
    supabaseMock.getBrowserSupabase.mockReturnValue(supabase)
    const zones = cloneZones()
    zones.hero.headline = "Hero Copy"
    zones.hero.date_container = {
      enabled: true,
      text: "14 Jun - 16 Jun",
      position: "bottom-center",
      background_color: "#111111",
      text_color: "#ffffff",
      radius: 12,
      opacity: 0.9,
      font_size: 18,
    }
    zones.pricing_settings = {
      show_price: true,
      show_mrp: true,
      show_offer_badge: true,
      offer_badge_type: "percentage",
      price_tag_style: "retail_split",
      price_position: "top-right",
      mrp_position: "inside_price_strip",
      offer_badge_position: "beside_price",
      price_badge_color: "#ff0000",
      mrp_badge_color: "#111111",
      offer_badge_color: "#00aa55",
      lock_price_positions: false,
      price_badge_size: 8,
      mrp_badge_size: 4,
      offer_badge_size: 6,
      price_block_position: { x: 42, y: 12 },
    }
    zones.store_overrides = {
      store_name: "Alphenta Mart",
      logo_url: "/logo.png",
      whatsapp_number: "9999999999",
    }
    const states = productStates(15)

    const saved = await saveFlyerToSupabase("11111111-1111-4111-8111-111111111111", zones, states, {
      title: "Top Bar Title",
      createVersion: true,
      reason: "manual",
    })

    expect(saved).toBe(true)
    expect(update).toHaveBeenCalledWith(expect.objectContaining({
      title: "Top Bar Title",
      product_states: states,
      zones: expect.objectContaining({
        hero: expect.objectContaining({
          backgroundImage: "/templates/hero/weekend-big-deals.png",
          date_container: expect.objectContaining({ text: "14 Jun - 16 Jun" }),
        }),
        pricing_settings: expect.objectContaining({ price_badge_color: "#ff0000" }),
        store_overrides: expect.objectContaining({ store_name: "Alphenta Mart" }),
      }),
      grid_layout: zones.productGrid.grid_layout,
      header_image_url: "/templates/hero/weekend-big-deals.png",
      language: "mr",
      copy_overrides: zones.copyOverrides,
      status: "saved",
    }))
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({
      flyer_id: "11111111-1111-4111-8111-111111111111",
      snapshot: expect.objectContaining({
        title: "Top Bar Title",
        product_states: states,
        zones: expect.objectContaining({ store_overrides: expect.any(Object) }),
      }),
    }))
  })

  it("persists edited AI flyer palette fields in saved zones", async () => {
    const updateEq = vi.fn(async () => ({ error: null }))
    const update = vi.fn(() => ({ eq: updateEq }))
    const supabase = { from: vi.fn(() => ({ update })) }
    supabaseMock.getBrowserSupabase.mockReturnValue(supabase)
    const zones = cloneZones()
    zones.templateSlug = "ai-lab-generated"
    zones.productGrid.productAreaBackground = "#ECFDF5"
    zones.productGrid.cardBackground = "#FFF7ED"
    zones.productGrid.globalCardBackground = "#FFF7ED"
    zones.productGrid.gridBorderColor = "#84CC16"
    zones.productGrid.priceBadgeColor = "#EA580C"
    zones.productGrid.discountBadgeBg = "#166534"
    zones.pricing_settings = {
      ...zones.pricing_settings!,
      price_badge_color: "#EA580C",
      mrp_badge_color: "#F59E0B",
      offer_badge_color: "#166534",
    }
    zones.footer.backgroundColor = "#134E4A"
    zones.footer.textColor = "#FFFFFF"
    zones.footer.accentColor = "#FDE68A"

    const saved = await saveFlyerToSupabase("11111111-1111-4111-8111-111111111111", zones, productStates(2), {
      reason: "manual",
    })

    expect(saved).toBe(true)
    expect(update).toHaveBeenCalledWith(expect.objectContaining({
      zones: expect.objectContaining({
        templateSlug: "ai-lab-generated",
        productGrid: expect.objectContaining({
          productAreaBackground: "#ECFDF5",
          cardBackground: "#FFF7ED",
          globalCardBackground: "#FFF7ED",
          gridBorderColor: "#84CC16",
          priceBadgeColor: "#EA580C",
          discountBadgeBg: "#166534",
        }),
        pricing_settings: expect.objectContaining({
          price_badge_color: "#EA580C",
          mrp_badge_color: "#F59E0B",
          offer_badge_color: "#166534",
        }),
        footer: expect.objectContaining({
          backgroundColor: "#134E4A",
          textColor: "#FFFFFF",
          accentColor: "#FDE68A",
        }),
      }),
    }))
  })

  it("records remote download metadata on the existing flyers row", async () => {
    const eq = vi.fn(async () => ({ error: null }))
    const update = vi.fn(() => ({ eq }))
    const supabase = { from: vi.fn(() => ({ update })) }
    supabaseMock.getBrowserSupabase.mockReturnValue(supabase)

    const recorded = await recordFlyerExportMetadata("11111111-1111-4111-8111-111111111111", {
      action: "downloaded",
      format: "pdf",
    })

    expect(recorded).toBe(true)
    expect(update).toHaveBeenCalledWith(expect.objectContaining({
      status: "downloaded",
      last_export_format: "pdf",
      last_exported_at: expect.any(String),
      last_downloaded_at: expect.any(String),
      updated_at: expect.any(String),
    }))
    expect(eq).toHaveBeenCalledWith("id", "11111111-1111-4111-8111-111111111111")
  })

  it("records export metadata together with the current flyer product state snapshot", async () => {
    const eq = vi.fn(async () => ({ error: null }))
    const update = vi.fn(() => ({ eq }))
    const supabase = { from: vi.fn(() => ({ update })) }
    supabaseMock.getBrowserSupabase.mockReturnValue(supabase)
    const zones = cloneZones()
    const states = productStates(15)

    const recorded = await recordFlyerExportMetadata("11111111-1111-4111-8111-111111111111", {
      action: "downloaded",
      format: "png",
      snapshot: { zones, productStates: states },
    })

    expect(recorded).toBe(true)
    expect(update).toHaveBeenCalledWith(expect.objectContaining({
      product_states: states,
      zones,
      grid_layout: zones.productGrid.grid_layout,
      status: "downloaded",
      last_export_format: "png",
      last_exported_at: expect.any(String),
      last_downloaded_at: expect.any(String),
    }))
  })

  it("does not let local downloaded metadata hide a stale server flyer status", async () => {
    localStorage.setItem("shelfsnap_flyer_zones_v1:remote-stale", JSON.stringify(cloneZones()))
    localStorage.setItem(
      "shelfsnap_flyer_metadata_v1:remote-stale",
      JSON.stringify({
        id: "remote-stale",
        status: "downloaded",
        updated_at: "2026-06-14T12:00:00.000Z",
        last_downloaded_at: "2026-06-14T12:00:00.000Z",
        last_exported_at: "2026-06-14T12:00:00.000Z",
        last_export_format: "png",
      })
    )

    const flyersQuery = {
      select: vi.fn(() => flyersQuery),
      eq: vi.fn(() => flyersQuery),
      limit: vi.fn(() => flyersQuery),
      order: vi.fn(async () => ({
        data: [
          {
            id: "remote-stale",
            title: "Server Draft",
            status: "draft",
            created_at: "2026-06-13T08:00:00.000Z",
            updated_at: "2026-06-14T09:00:00.000Z",
            template_id: "template-1",
            language: "en",
            png_url: null,
            pdf_url: null,
            product_states: [],
            last_exported_at: null,
            last_downloaded_at: null,
            last_shared_at: null,
            last_printed_at: null,
            last_export_format: null,
            templates: { name: "Weekend Big Deals", slug: "weekend-big-deals", preview_image_url: "/remote.png" },
          },
        ],
        error: null,
      })),
    }
    const storeQuery = {
      select: vi.fn(() => storeQuery),
      eq: vi.fn(() => storeQuery),
      maybeSingle: vi.fn(async () => ({ data: { id: "store-1" } })),
    }
    const supabase = {
      auth: { getUser: vi.fn(async () => ({ data: { user: { id: "user-1" } } })) },
      from: vi.fn((table: string) => {
        if (table === "stores") return storeQuery
        if (table === "flyers") return flyersQuery
        throw new Error(`Unexpected table ${table}`)
      }),
    }
    supabaseMock.getBrowserSupabase.mockReturnValue(supabase)

    const flyers = await listUserFlyers()

    expect(flyers).toHaveLength(1)
    expect(flyers[0]).toMatchObject({
      id: "remote-stale",
      status: "unfinished",
      last_downloaded_at: null,
      last_export_format: null,
      source: "remote",
    })
  })

  it("returns false when the remote export metadata update fails even if local fallback was written", async () => {
    localStorage.setItem("shelfsnap_flyer_zones_v1:11111111-1111-4111-8111-111111111111", JSON.stringify(cloneZones()))
    const firstEq = vi.fn(async () => ({ error: { message: "column last_exported_at does not exist" } }))
    const secondEq = vi.fn(async () => ({ error: null }))
    const update = vi
      .fn()
      .mockReturnValueOnce({ eq: firstEq })
      .mockReturnValueOnce({ eq: secondEq })
    const supabase = { from: vi.fn(() => ({ update })) }
    supabaseMock.getBrowserSupabase.mockReturnValue(supabase)

    const recorded = await recordFlyerExportMetadata("11111111-1111-4111-8111-111111111111", {
      action: "downloaded",
      format: "png",
    })

    expect(recorded).toBe(false)
    expect(JSON.parse(localStorage.getItem("shelfsnap_flyer_metadata_v1:11111111-1111-4111-8111-111111111111") ?? "{}")).toMatchObject({
      status: "downloaded",
      last_export_format: "png",
    })
  })
})
