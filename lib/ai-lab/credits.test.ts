import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import {
  AI_LAB_CREDITS_KEY,
  canEdit,
  canGenerate,
  consumeEdit,
  consumeGeneration,
  getEditsRemaining,
  getGenerationsRemaining,
  readAILabCredits,
} from "@/lib/ai-lab/credits"

describe("AI Lab credits", () => {
  beforeEach(() => {
    localStorage.clear()
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-06-13T10:00:00+05:30"))
  })

  afterEach(() => {
    vi.useRealTimers()
    localStorage.clear()
  })

  it("resets daily credits and edit counts when the stored date changes", () => {
    localStorage.setItem(
      AI_LAB_CREDITS_KEY,
      JSON.stringify({
        date: "2026-06-12",
        generations_used: 4,
        generations_limit: 5,
        edits: { "ai-old": 2 },
      })
    )

    expect(readAILabCredits()).toEqual({
      date: "2026-06-13",
      generations_used: 0,
      generations_limit: 5,
      edits: {},
    })
  })

  it("returns false once the user has used 5 generations today", () => {
    for (let index = 0; index < 5; index += 1) {
      consumeGeneration()
    }

    expect(canGenerate()).toBe(false)
    expect(getGenerationsRemaining()).toBe(0)
  })

  it("returns false once 3 edits are used for a flyer", () => {
    consumeEdit("ai-123")
    consumeEdit("ai-123")
    consumeEdit("ai-123")

    expect(canEdit("ai-123")).toBe(false)
    expect(getEditsRemaining("ai-123")).toBe(0)
    expect(canEdit("ai-other")).toBe(true)
  })

  it("does not reset credits within the same day", () => {
    consumeGeneration()
    consumeEdit("ai-123")
    vi.setSystemTime(new Date("2026-06-13T23:59:00+05:30"))

    expect(readAILabCredits()).toMatchObject({
      date: "2026-06-13",
      generations_used: 1,
      edits: { "ai-123": 1 },
    })
    expect(getGenerationsRemaining()).toBe(4)
    expect(getEditsRemaining("ai-123")).toBe(2)
  })
})
