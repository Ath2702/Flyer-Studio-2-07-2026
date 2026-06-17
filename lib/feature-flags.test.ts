import { afterEach, describe, expect, it, vi } from "vitest"

import { isAILabEnabled } from "@/lib/feature-flags"

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("isAILabEnabled", () => {
  it("is enabled when NEXT_PUBLIC_AI_LAB_ENABLED=1", () => {
    vi.stubEnv("NEXT_PUBLIC_AI_LAB_ENABLED", "1")
    vi.stubEnv("NEXT_PUBLIC_DEV_PREVIEW", "")
    expect(isAILabEnabled()).toBe(true)
  })

  it("stays disabled under dev preview alone (auth bypass is not a feature switch)", () => {
    vi.stubEnv("NEXT_PUBLIC_AI_LAB_ENABLED", "")
    vi.stubEnv("NEXT_PUBLIC_DEV_PREVIEW", "1")
    expect(isAILabEnabled()).toBe(false)
  })

  it("is disabled (hidden from the public) by default", () => {
    vi.stubEnv("NEXT_PUBLIC_AI_LAB_ENABLED", "")
    vi.stubEnv("NEXT_PUBLIC_DEV_PREVIEW", "")
    expect(isAILabEnabled()).toBe(false)
  })
})
