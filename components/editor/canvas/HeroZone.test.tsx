import { fireEvent, render } from "@testing-library/react"
import { createElement } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { HeroZone } from "@/components/editor/canvas/HeroZone"
import { useEditorStore } from "@/lib/editor-store"
import { sampleTemplates } from "@/lib/sample-templates"

function localWeekendZones() {
  const zones = JSON.parse(JSON.stringify(sampleTemplates[0].defaultZones))
  zones.templateSlug = "weekend-big-deals"
  zones.hero.backgroundImage = "/templates/hero/weekend-big-deals.png"
  return zones
}

describe("HeroZone", () => {
  beforeEach(() => {
    useEditorStore.getState().init("hero-zone-test", localWeekendZones())
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("swaps a missing local hero image to the template Pollinations fallback", () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {})
    const { container } = render(createElement(HeroZone))

    const image = container.querySelector('img[src="/templates/hero/weekend-big-deals.png"]') as HTMLImageElement | null
    expect(image).not.toBeNull()

    fireEvent.error(image!)

    const fallback = container.querySelector('img[src*="image.pollinations.ai"]')
    expect(consoleError).toHaveBeenCalledWith(expect.stringContaining("weekend-big-deals"))
    expect(fallback).not.toBeNull()
  })
})
