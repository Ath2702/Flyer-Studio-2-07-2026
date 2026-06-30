import { afterEach, describe, expect, it } from "vitest"

import { getBrowserSupabase } from "@/lib/supabase/client"

const originalNodeEnv = process.env.NODE_ENV
const originalDevPreview = process.env.NEXT_PUBLIC_DEV_PREVIEW

function setEnv(nodeEnv: string | undefined, devPreview: string | undefined) {
  ;(process.env as Record<string, string | undefined>).NODE_ENV = nodeEnv
  process.env.NEXT_PUBLIC_DEV_PREVIEW = devPreview
}

afterEach(() => {
  setEnv(originalNodeEnv, originalDevPreview)
})

describe("getBrowserSupabase", () => {
  it("throws when dev preview is enabled in production", () => {
    setEnv("production", "1")

    expect(() => getBrowserSupabase()).toThrow(
      "FATAL: NEXT_PUBLIC_DEV_PREVIEW=1 in production client build"
    )
  })

  it("returns the mock client outside production when dev preview is enabled", async () => {
    setEnv("development", "1")

    const supabase = getBrowserSupabase()
    const userResult = await (supabase as NonNullable<typeof supabase>).auth.getUser()

    expect(userResult.data.user.email).toBe("owner@example.com")
  })
})
