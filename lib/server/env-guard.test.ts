import { afterEach, describe, expect, it } from "vitest"

import { assertDevPreviewDisabledInProduction, isDevPreview } from "@/lib/server/env-guard"

const originalNodeEnv = process.env.NODE_ENV
const originalDevPreview = process.env.NEXT_PUBLIC_DEV_PREVIEW

function setEnv(nodeEnv: string | undefined, devPreview: string | undefined) {
  ;(process.env as Record<string, string | undefined>).NODE_ENV = nodeEnv
  process.env.NEXT_PUBLIC_DEV_PREVIEW = devPreview
}

afterEach(() => {
  setEnv(originalNodeEnv, originalDevPreview)
})

describe("assertDevPreviewDisabledInProduction", () => {
  it("throws when dev preview is enabled in production", () => {
    setEnv("production", "1")
    expect(() => assertDevPreviewDisabledInProduction()).toThrow(/NEXT_PUBLIC_DEV_PREVIEW/)
  })

  it("does not throw in production when dev preview is off", () => {
    setEnv("production", undefined)
    expect(() => assertDevPreviewDisabledInProduction()).not.toThrow()
  })

  it("does not throw outside production even when dev preview is on", () => {
    setEnv("development", "1")
    expect(() => assertDevPreviewDisabledInProduction()).not.toThrow()
  })
})

describe("isDevPreview", () => {
  it("is true only when the flag is exactly '1'", () => {
    setEnv("development", "1")
    expect(isDevPreview()).toBe(true)
    setEnv("development", "true")
    expect(isDevPreview()).toBe(false)
    setEnv("development", undefined)
    expect(isDevPreview()).toBe(false)
  })
})
