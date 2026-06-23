import { beforeEach, describe, expect, it } from "vitest"

import {
  AI_LAB_GENERATED_HEROES_KEY,
  MAX_GENERATED_HERO_HISTORY,
  markGeneratedHeroUsed,
  readGeneratedHeroHistory,
  removeGeneratedHeroHistoryItem,
  upsertGeneratedHeroHistoryItem,
  type GeneratedHeroHistoryItem,
} from "@/lib/ai-lab/hero-history"

function item(id: string, patch: Partial<GeneratedHeroHistoryItem> = {}): GeneratedHeroHistoryItem {
  return {
    id,
    prompt: `Prompt ${id}`,
    language: "en",
    image_url: `data:image/jpeg;base64,thumb-${id}`,
    palette_json: null,
    status: "generated",
    used_flyer_id: null,
    created_at: `2026-06-15T09:${String(id).padStart(2, "0")}:00.000Z`,
    ...patch,
  }
}

describe("AI Lab generated hero history", () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it("stores recent generated heroes without duplicate cards for the same image", () => {
    upsertGeneratedHeroHistoryItem(item("old", { image_url: "data:image/jpeg;base64,same" }))
    upsertGeneratedHeroHistoryItem(item("new", { image_url: "data:image/jpeg;base64,same", prompt: "New prompt" }))

    expect(readGeneratedHeroHistory()).toEqual([
      expect.objectContaining({ id: "new", prompt: "New prompt", image_url: "data:image/jpeg;base64,same" }),
    ])
  })

  it("keeps only the most recent generated hero cards", () => {
    for (let index = 0; index < MAX_GENERATED_HERO_HISTORY + 3; index += 1) {
      upsertGeneratedHeroHistoryItem(item(String(index)))
    }

    const history = readGeneratedHeroHistory()
    expect(history).toHaveLength(MAX_GENERATED_HERO_HISTORY)
    expect(history[0]?.id).toBe(String(MAX_GENERATED_HERO_HISTORY + 2))
    expect(history.at(-1)?.id).toBe("3")
  })

  it("marks a generated hero as used in a flyer and can remove it safely", () => {
    upsertGeneratedHeroHistoryItem(item("hero-1"))

    markGeneratedHeroUsed("hero-1", "ai-flyer-1")

    expect(readGeneratedHeroHistory()[0]).toMatchObject({
      id: "hero-1",
      status: "used",
      used_flyer_id: "ai-flyer-1",
    })

    removeGeneratedHeroHistoryItem("hero-1")
    expect(localStorage.getItem(AI_LAB_GENERATED_HEROES_KEY)).toBe("[]")
  })

  it("preserves cleanup regenerate reason metadata for future training data", () => {
    upsertGeneratedHeroHistoryItem(item("strict-hero", { regenerate_reason: "basket_strict" }))

    expect(readGeneratedHeroHistory()[0]).toMatchObject({
      id: "strict-hero",
      regenerate_reason: "basket_strict",
    })
  })
})
