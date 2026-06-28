import { beforeEach, describe, expect, it, vi } from "vitest"

import { POST } from "@/app/api/flyers/create/route"
import { resolveAccountAccess } from "@/lib/server/account-gate"
import { getServerSupabase } from "@/lib/supabase/server"

vi.mock("@/lib/supabase/server", () => ({
  getServerSupabase: vi.fn(),
}))
vi.mock("@/lib/server/account-gate", () => ({ resolveAccountAccess: vi.fn() }))

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((next) => {
    resolve = next
  })
  return { promise, resolve }
}

async function waitForCondition(condition: () => boolean) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    if (condition()) return
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

describe("POST /api/flyers/create", () => {
  beforeEach(() => {
    vi.mocked(resolveAccountAccess).mockReset()
    vi.mocked(resolveAccountAccess).mockResolvedValue({
      status: "active",
      canUseEditor: true,
      canExport: true,
      canDownload: true,
      canPreview: true,
      trialCreditsRemaining: 0,
      trialDaysRemaining: 0,
      lockoutCountdownDays: 0,
    })
  })

  it("starts the independent store and template lookups before awaiting either result", async () => {
    const events: string[] = []
    const storeLookup = deferred<{ data: { id: string }; error: null }>()
    const templateLookup = deferred<{ data: { id: string }; error: null }>()
    let insertPayload: Record<string, unknown> | null = null

    vi.mocked(getServerSupabase).mockResolvedValue({
      auth: {
        getUser: vi.fn(async () => ({ data: { user: { id: "user-parallel-create" } } })),
      },
      from: vi.fn((table: string) => {
        const query = {
          select: vi.fn(() => query),
          eq: vi.fn(() => query),
          insert: vi.fn((payload: Record<string, unknown>) => {
            insertPayload = payload
            return query
          }),
          maybeSingle: vi.fn(() => {
            events.push(`${table}:lookup-started`)
            if (table === "stores") return storeLookup.promise
            if (table === "templates") return templateLookup.promise
            return Promise.resolve({ data: null, error: null })
          }),
          single: vi.fn(async () => ({ data: { id: "flyer-created-id" }, error: null })),
        }
        return query
      }),
    } as never)

    const responsePromise = POST(
      new Request("http://localhost/api/flyers/create", {
        method: "POST",
        body: JSON.stringify({ templateSlug: "weekend-big-deals", title: "Weekend Big Deals" }),
      })
    )

    await waitForCondition(() => events.includes("stores:lookup-started"))
    expect(events).toContain("stores:lookup-started")

    let lookupStartError: unknown = null
    try {
      expect(events).toEqual(["stores:lookup-started", "templates:lookup-started"])
    } catch (error) {
      lookupStartError = error
    }

    storeLookup.resolve({ data: { id: "store-1" }, error: null })
    await Promise.resolve()
    templateLookup.resolve({ data: { id: "template-1" }, error: null })

    const response = await responsePromise

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ flyerId: "flyer-created-id" })
    expect(insertPayload).toMatchObject({
      store_id: "store-1",
      template_id: "template-1",
      title: "Weekend Big Deals",
      status: "draft",
      language: "en",
    })

    if (lookupStartError) throw lookupStartError
  })
})
