import { beforeEach, describe, expect, it } from "vitest"

import {
  clearTemplatesViewState,
  loadTemplatesViewState,
  saveTemplatesViewState,
  type TemplatesViewState,
} from "@/lib/templates-scroll"

const SAMPLE: TemplatesViewState = {
  scrollY: 1840,
  query: "diwali",
  campaignType: "festival-offer",
  productCategory: "snacks-namkeen",
  quickFilter: null,
  languageFilter: "en",
  tab: "templates",
}

describe("templates view state (scroll + filters)", () => {
  beforeEach(() => {
    window.sessionStorage.clear()
  })

  it("stores scroll position and active filters on template open and restores them", () => {
    saveTemplatesViewState(SAMPLE)
    expect(loadTemplatesViewState()).toEqual(SAMPLE)
  })

  it("returns null on a direct visit with no saved state (starts at the top)", () => {
    expect(loadTemplatesViewState()).toBeNull()
  })

  it("restores the saved scroll row when returning from Studio", () => {
    saveTemplatesViewState({ ...SAMPLE, scrollY: 4200 })
    expect(loadTemplatesViewState()?.scrollY).toBe(4200)
  })

  it("clears saved state when appropriate", () => {
    saveTemplatesViewState(SAMPLE)
    clearTemplatesViewState()
    expect(loadTemplatesViewState()).toBeNull()
  })

  it("ignores malformed saved state instead of throwing", () => {
    window.sessionStorage.setItem("alphenta.templates.scroll.v1", "{not json")
    expect(loadTemplatesViewState()).toBeNull()
  })
})
