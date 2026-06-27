import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const supabaseClientMock = vi.hoisted(() => ({
  current: null as null | {
    from: ReturnType<typeof vi.fn>
  },
}))

vi.mock("@/lib/supabase/client", () => ({
  getBrowserSupabase: () => supabaseClientMock.current,
}))

import { fetchSupabaseTemplates, clearSupabaseTemplatesQueryCache } from "@/lib/supabase-templates"
import { SUPABASE_TEMPLATES_CACHE_KEY } from "@/lib/sample-templates"

function makeSupabaseClient(rowBatches: Array<Array<Record<string, unknown>>>) {
  let orderCalls = 0
  const query = {
    select: vi.fn(() => query),
    order: vi.fn(() => {
      orderCalls += 1
      if (orderCalls % 2 === 0) {
        return Promise.resolve({ data: rowBatches.shift() ?? [], error: null })
      }
      return query
    }),
  }
  return {
    from: vi.fn(() => query),
  }
}

describe("fetchSupabaseTemplates", () => {
  beforeEach(() => {
    localStorage.clear()
    clearSupabaseTemplatesQueryCache()
  })

  afterEach(() => {
    localStorage.clear()
    clearSupabaseTemplatesQueryCache()
    vi.clearAllMocks()
  })

  it("runs a fresh Supabase select after a previous fetch instead of returning a stale query-cache result", async () => {
    const client = makeSupabaseClient([
      [{ slug: "old-template", is_published: true }],
      [{ slug: "fresh-template", is_published: true }],
    ])
    supabaseClientMock.current = client
    const templatesChanged = vi.fn()
    window.addEventListener("templates-changed", templatesChanged)

    const first = await fetchSupabaseTemplates()
    const second = await fetchSupabaseTemplates()

    window.removeEventListener("templates-changed", templatesChanged)

    expect(client.from).toHaveBeenCalledTimes(2)
    expect(first.map((row) => row.slug)).toEqual(["old-template"])
    expect(second.map((row) => row.slug)).toEqual(["fresh-template"])
    expect(templatesChanged).toHaveBeenCalledTimes(2)
    expect(JSON.parse(localStorage.getItem(SUPABASE_TEMPLATES_CACHE_KEY) ?? "[]")).toEqual([
      { slug: "fresh-template", is_published: true },
    ])
  })
})
