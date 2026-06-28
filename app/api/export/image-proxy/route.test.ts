import { beforeEach, describe, expect, it, vi } from "vitest"

import { GET } from "@/app/api/export/image-proxy/route"

const serverMocks = vi.hoisted(() => ({
  getServerSupabase: vi.fn(),
}))

const accountGateMocks = vi.hoisted(() => ({
  resolveAccountAccess: vi.fn(),
}))

vi.mock("@/lib/supabase/server", () => ({
  getServerSupabase: serverMocks.getServerSupabase,
}))

vi.mock("@/lib/server/account-gate", () => ({
  resolveAccountAccess: accountGateMocks.resolveAccountAccess,
}))

function requestFor(url: string) {
  return new Request(`http://localhost/api/export/image-proxy?url=${encodeURIComponent(url)}`)
}

describe("export image proxy route", () => {
  beforeEach(() => {
    vi.unstubAllGlobals()
    serverMocks.getServerSupabase.mockReset()
    accountGateMocks.resolveAccountAccess.mockReset()
    serverMocks.getServerSupabase.mockReturnValue({
      auth: { getUser: vi.fn(async () => ({ data: { user: { id: "user-1" } } })) },
    })
    accountGateMocks.resolveAccountAccess.mockResolvedValue({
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

  it("serves known public Supabase storage images with immutable cache headers", async () => {
    const imageBytes = new Uint8Array([1, 2, 3])
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(imageBytes, {
        headers: { "Content-Type": "image/png" },
        status: 200,
      }))
    )

    const response = await GET(requestFor("https://proj.supabase.co/storage/v1/object/public/header-images/hero.png"))

    expect(response.status).toBe(200)
    expect(response.headers.get("Content-Type")).toBe("image/png")
    expect(response.headers.get("Cache-Control")).toBe("public, max-age=31536000, immutable")
    await expect(response.arrayBuffer()).resolves.toEqual(imageBytes.buffer)
  })

  it("blocks signed or private storage URLs", async () => {
    vi.stubGlobal("fetch", vi.fn())

    const response = await GET(requestFor("https://proj.supabase.co/storage/v1/object/sign/store-uploads/user-1/logo.png?token=secret"))

    expect(response.status).toBe(403)
    expect(fetch).not.toHaveBeenCalled()
  })

  it("allows the current external fallback hero host", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(new Uint8Array([4, 5, 6]), {
        headers: { "Content-Type": "image/jpeg" },
        status: 200,
      }))
    )

    const response = await GET(requestFor("https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=640"))

    expect(response.status).toBe(200)
    expect(response.headers.get("Content-Type")).toBe("image/jpeg")
  })

  it("rejects allowed URLs that do not return image content", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("not an image", {
        headers: { "Content-Type": "text/plain" },
        status: 200,
      }))
    )

    const response = await GET(requestFor("https://proj.supabase.co/storage/v1/object/public/header-images/hero.txt"))

    expect(response.status).toBe(415)
  })
})
