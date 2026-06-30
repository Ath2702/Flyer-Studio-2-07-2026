import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { createClient } from "@supabase/supabase-js"
import { POST } from "@/app/api/remove-bg/route"
import { resolveAccountAccess } from "@/lib/server/account-gate"
import { getServerSupabase } from "@/lib/supabase/server"

vi.mock("@supabase/supabase-js", () => ({
  createClient: vi.fn(),
}))
vi.mock("@/lib/supabase/server", () => ({
  getServerSupabase: vi.fn(),
}))
vi.mock("@/lib/server/account-gate", () => ({ resolveAccountAccess: vi.fn() }))

describe("remove-bg route", () => {
  const originalRemoveBgKey = process.env.REMOVE_BG_API_KEY
  const originalSupabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const originalServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  beforeEach(() => {
    vi.restoreAllMocks()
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
    process.env.REMOVE_BG_API_KEY = "remove-bg-key"
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co"
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-key"
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    process.env.REMOVE_BG_API_KEY = originalRemoveBgKey
    process.env.NEXT_PUBLIC_SUPABASE_URL = originalSupabaseUrl
    process.env.SUPABASE_SERVICE_ROLE_KEY = originalServiceRoleKey
  })

  it("rejects unauthenticated callers with 401", async () => {
    vi.mocked(getServerSupabase).mockReturnValue({
      auth: { getUser: async () => ({ data: { user: null } }) },
    } as never)

    const response = await POST({ formData: async () => new FormData() } as Request)

    expect(response.status).toBe(401)
  })

  it("uploads the remove.bg PNG result to Supabase storage and returns its signed URL", async () => {
    // Dev-preview bypass lets the test exercise the happy path without a real session.
    vi.stubEnv("NEXT_PUBLIC_DEV_PREVIEW", "1")
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer,
      }))
    )

    const upload = vi.fn(async () => ({
      data: { path: "rmbg/dev/rmbg_123.png" },
      error: null,
    }))
    const createSignedUrl = vi.fn(async () => ({
      data: { signedUrl: "https://cdn.example/signed.png" },
      error: null,
    }))
    const from = vi.fn(() => ({ upload, createSignedUrl }))
    vi.mocked(createClient).mockReturnValue({ storage: { from } } as never)
    vi.spyOn(Date, "now").mockReturnValue(123)

    const formData = new FormData()
    formData.append("image", new File(["demo"], "demo.jpg", { type: "image/jpeg" }))

    const response = await POST({ formData: async () => formData } as Request)

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ url: "https://cdn.example/signed.png" })
    expect(fetch).toHaveBeenCalledWith(
      "https://api.remove.bg/v1.0/removebg",
      expect.objectContaining({
        method: "POST",
        headers: { "X-Api-Key": "remove-bg-key" },
      })
    )
    expect(createClient).toHaveBeenCalledWith("https://example.supabase.co", "service-role-key")
    expect(from).toHaveBeenCalledWith("store-uploads")
    // Dev preview scopes uploads under the "dev" folder.
    expect(upload).toHaveBeenCalledWith(
      "rmbg/dev/rmbg_123.png",
      expect.any(ArrayBuffer),
      { contentType: "image/png", upsert: false }
    )
    expect(createSignedUrl).toHaveBeenCalledWith("rmbg/dev/rmbg_123.png", expect.any(Number))
  })

  it("scopes the upload path by the authenticated user id", async () => {
    vi.mocked(getServerSupabase).mockReturnValue({
      auth: { getUser: async () => ({ data: { user: { id: "user-42" } } }) },
    } as never)
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: true, arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer }))
    )

    const upload = vi.fn(async () => ({ data: { path: "rmbg/user-42/rmbg_123.png" }, error: null }))
    const createSignedUrl = vi.fn(async () => ({
      data: { signedUrl: "https://cdn.example/signed.png" },
      error: null,
    }))
    const from = vi.fn(() => ({ upload, createSignedUrl }))
    vi.mocked(createClient).mockReturnValue({ storage: { from } } as never)
    vi.spyOn(Date, "now").mockReturnValue(123)

    const formData = new FormData()
    formData.append("image", new File(["demo"], "demo.jpg", { type: "image/jpeg" }))

    const response = await POST({ formData: async () => formData } as Request)

    expect(response.status).toBe(200)
    expect(upload).toHaveBeenCalledWith(
      "rmbg/user-42/rmbg_123.png",
      expect.any(ArrayBuffer),
      { contentType: "image/png", upsert: false }
    )
  })

  it("returns 501 when storage service env is missing", async () => {
    vi.stubEnv("NEXT_PUBLIC_DEV_PREVIEW", "1")
    delete process.env.SUPABASE_SERVICE_ROLE_KEY
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: true, arrayBuffer: async () => new Uint8Array([1]).buffer }))
    )

    const formData = new FormData()
    formData.append("image", new File(["demo"], "demo.jpg", { type: "image/jpeg" }))

    const response = await POST({ formData: async () => formData } as Request)
    expect(response.status).toBe(501)
  })
})
