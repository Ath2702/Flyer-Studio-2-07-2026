import { beforeEach, describe, expect, it, vi } from "vitest"

const supabaseMocks = vi.hoisted(() => ({
  getServerSupabase: vi.fn(),
  update: vi.fn(),
  eq: vi.fn(),
  getUser: vi.fn(),
}))

vi.mock("@/lib/supabase/server", () => ({
  getServerSupabase: supabaseMocks.getServerSupabase,
}))

vi.mock("@/lib/server/cache-invalidation", () => ({
  invalidateTemplateCaches: vi.fn(async () => undefined),
}))

import { POST } from "@/app/api/templates/palette-from-hero/route"
import { invalidateTemplateCaches } from "@/lib/server/cache-invalidation"

function pixels(blocks: Array<{ rgb: [number, number, number]; count: number }>): number[] {
  const out: number[] = []
  for (const { rgb, count } of blocks) {
    for (let i = 0; i < count; i += 1) out.push(rgb[0], rgb[1], rgb[2], 255)
  }
  return out
}

function post(body: unknown) {
  return POST(new Request("http://localhost/api/templates/palette-from-hero", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }))
}

describe("POST /api/templates/palette-from-hero", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    supabaseMocks.eq.mockResolvedValue({ error: null })
    supabaseMocks.update.mockReturnValue({ eq: supabaseMocks.eq })
    supabaseMocks.getUser.mockResolvedValue({ data: { user: { id: "u1" } } })
    supabaseMocks.getServerSupabase.mockResolvedValue({
      auth: { getUser: supabaseMocks.getUser },
      from: () => ({ update: supabaseMocks.update }),
    })
  })

  it("extracts a deterministic palette wrapper from pixels", async () => {
    const body = { pixels: pixels([{ rgb: [22, 101, 52], count: 600 }, { rgb: [250, 204, 21], count: 200 }, { rgb: [255, 255, 255], count: 200 }]) }
    const res = await post(body)
    expect(res.status).toBe(200)
    const { wrapper } = (await res.json()) as { wrapper: Record<string, unknown> }
    expect(wrapper.palette_source).toBe("hero-auto")
    expect(wrapper.palette_last_generated).toEqual(expect.any(String))
    expect(wrapper).toHaveProperty("extracted_colors")
    expect(wrapper).toHaveProperty("confidence_score")
    expect(wrapper).toHaveProperty("warnings")
    expect(wrapper).toHaveProperty("palette_custom")
    expect((wrapper.palette as { primary_color: string }).primary_color).toBe("#166534")
    expect((wrapper.palette_custom as { gridBackground: string }).gridBackground).toMatch(/^#[0-9A-F]{6}$/)
  })

  it("rejects a non-RGBA pixels array", async () => {
    const res = await post({ pixels: [1, 2, 3] }) // length not divisible by 4
    expect(res.status).toBe(400)
  })

  it("rejects an oversized payload", async () => {
    const res = await post({ pixels: new Array(200 * 200 * 4 + 4).fill(120) })
    expect(res.status).toBe(413)
  })

  it("save_default requires a templateSlug", async () => {
    const res = await post({ mode: "save_default", wrapper: { palette: {} } })
    expect(res.status).toBe(400)
  })

  it("save_default returns 401 when unauthenticated", async () => {
    supabaseMocks.getUser.mockResolvedValue({ data: { user: null } })
    const res = await post({ mode: "save_default", templateSlug: "weekend-big-deals", wrapper: { palette: { primary_color: "#166534" } } })
    expect(res.status).toBe(401)
  })

  it("save_default returns 403 for a non-admin authenticated user", async () => {
    const prev = process.env.TEMPLATE_ADMIN_USER_IDS
    process.env.TEMPLATE_ADMIN_USER_IDS = "someone-else"
    try {
      const res = await post({ mode: "save_default", templateSlug: "weekend-big-deals", wrapper: { palette: { primary_color: "#166534" } } })
      expect(res.status).toBe(403)
      expect(supabaseMocks.update).not.toHaveBeenCalled()
    } finally {
      process.env.TEMPLATE_ADMIN_USER_IDS = prev
    }
  })

  it("save_default persists the wrapper to templates.style_json for an admin", async () => {
    const prev = process.env.TEMPLATE_ADMIN_USER_IDS
    process.env.TEMPLATE_ADMIN_USER_IDS = "u1"
    try {
      const res = await post({
        mode: "save_default",
        templateSlug: "weekend-big-deals",
        wrapper: {
          palette_source: "hero-auto",
          palette_last_generated: "2026-06-23T00:00:00.000Z",
          palette_custom: {
            heroDominant: "#166534",
            heroBackground: "#DCFCE7",
            heroSecondary: "#14532D",
            accent: "#FACC15",
            gridBackground: "#0F4825",
            gridGutter: "#0B3B1E",
            gridBorder: "#84CC16",
            footerBackground: "#14532D",
            footerText: "#FFFFFF",
            footerAccent: "#BEF264",
            priceBadgeBackground: "#166534",
            priceBadgeText: "#FFFFFF",
            dateBadgeBackground: "#FACC15",
            dateBadgeText: "#422006",
            cardBackground: "#FFFFFF",
            cardBorder: "#BBF7D0",
          },
          palette: { primary_color: "#166534" },
        },
      })
      expect(res.status).toBe(200)
      expect(supabaseMocks.update).toHaveBeenCalledTimes(1)
      expect(supabaseMocks.update).toHaveBeenCalledWith({
        style_json: expect.objectContaining({
          palette_source: "hero-auto",
          palette_custom: expect.objectContaining({
            gridBackground: "#0F4825",
          }),
        }),
      })
      expect(supabaseMocks.eq).toHaveBeenCalledWith("slug", "weekend-big-deals")
      expect(invalidateTemplateCaches).toHaveBeenCalledTimes(1)
    } finally {
      process.env.TEMPLATE_ADMIN_USER_IDS = prev
    }
  })
})
