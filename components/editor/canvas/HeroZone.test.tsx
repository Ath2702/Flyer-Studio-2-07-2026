import { fireEvent, render, screen } from "@testing-library/react"
import { createElement } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { HeroZone } from "@/components/editor/canvas/HeroZone"
import { useEditorStore } from "@/lib/editor-store"
import { sampleTemplates } from "@/lib/sample-templates"
import { saveStoreProfile, STORE_PROFILE_KEY } from "@/lib/store-profile"

function localWeekendZones() {
  const zones = JSON.parse(JSON.stringify(sampleTemplates[0].defaultZones))
  zones.templateSlug = "weekend-big-deals"
  zones.hero.backgroundImage = "/templates/hero/weekend-big-deals.png"
  return zones
}

describe("HeroZone", () => {
  beforeEach(() => {
    localStorage.removeItem(STORE_PROFILE_KEY)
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

  it("does not render headline or subheadline overlays for designed hero images", () => {
    const zones = localWeekendZones()
    zones.hero.hero_mode = "designed_image"
    zones.hero.show_headline_overlay = false
    zones.hero.show_subheadline_overlay = false
    zones.hero.show_date_badge = false
    useEditorStore.getState().init("designed-hero-test", zones)

    const { queryByTestId } = render(createElement(HeroZone))

    expect(queryByTestId("hero-headline")).toBeNull()
    expect(queryByTestId("hero-subheadline")).toBeNull()
    expect(queryByTestId("hero-offer-date")).toBeNull()
  })

  it("keeps a cleared editable headline from falling back to template copy", () => {
    const zones = localWeekendZones()
    zones.hero.hero_mode = "editable_overlay"
    zones.hero.show_headline_overlay = true
    zones.copyOverrides = { "en:hero.headline": "" }
    useEditorStore.getState().init("cleared-headline-test", zones)

    const { queryByTestId } = render(createElement(HeroZone))

    expect(queryByTestId("hero-headline")).toBeNull()
  })

  it("places the logo in a top-left safe-zone badge with flyer override priority", () => {
    saveStoreProfile({ logo_url: "/uploads/profile-logo.png" })
    const zones = localWeekendZones()
    zones.hero.show_logo_placeholder = true
    zones.hero.logoPosition = "top-left"
    zones.hero.logoSize = "medium"
    ;(zones as typeof zones & { store_overrides: { logo_url: string } }).store_overrides = { logo_url: "/uploads/flyer-logo.png" }
    useEditorStore.getState().init("hero-logo-test", zones)

    const { container } = render(createElement(HeroZone))
    const badge = screen.getByTestId("hero-logo-badge")
    const image = container.querySelector('img[alt="Store logo"]')

    expect(badge).toHaveAttribute("data-position", "top-left")
    expect(badge).toHaveClass("left-6", "top-6")
    expect(image).toHaveAttribute("src", "/uploads/flyer-logo.png")
    expect(image).toHaveClass("object-contain")
  })
})
