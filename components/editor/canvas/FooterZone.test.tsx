import { render, screen } from "@testing-library/react"
import { createElement } from "react"
import { beforeEach, describe, expect, it } from "vitest"

import { FooterZone } from "@/components/editor/canvas/FooterZone"
import { useEditorStore } from "@/lib/editor-store"
import { sampleTemplates } from "@/lib/sample-templates"
import { saveStoreProfile, STORE_PROFILE_KEY } from "@/lib/store-profile"

function localWeekendZones() {
  const zones = JSON.parse(JSON.stringify(sampleTemplates[0].defaultZones))
  zones.templateSlug = "weekend-big-deals"
  zones.footer.logoVisible = true
  return zones
}

describe("FooterZone", () => {
  beforeEach(() => {
    localStorage.removeItem(STORE_PROFILE_KEY)
    saveStoreProfile({
      name: "Wide Logo Mart",
      address: "Main Road",
      logo_url: "/uploads/wide-logo.png",
      whatsapp_number: "+919876543210",
    })
    useEditorStore.getState().init("footer-zone-test", localWeekendZones())
  })

  it("renders the footer logo proportionally without a fixed card wrapper", () => {
    const { container } = render(createElement(FooterZone))
    const badge = screen.getByTestId("footer-logo-badge")
    const image = container.querySelector('img[alt="Store logo"]')

    expect(badge).toHaveAttribute("data-logo-variant", "footer")
    expect(badge).toHaveClass("bg-transparent")
    expect(badge.className).not.toMatch(/\b(?:bg-white|rounded|p-|px-|py-|m-|mx-|my-|shadow|ring-)/)
    expect(badge).toHaveStyle({ maxHeight: "56px", maxWidth: "96px" })
    expect(image).toHaveClass("object-contain")
    expect(image).toHaveClass("max-h-full", "max-w-full")
    expect(image).not.toHaveClass("object-cover")
  })

  it("uses flyer store overrides before profile values and neutral editor fallbacks", () => {
    const zones = localWeekendZones()
    zones.store_overrides = {
      store_name: "Override Market",
      address: "Override Road",
      whatsapp_number: "+910000000000",
    }
    useEditorStore.getState().init("footer-override-test", zones)

    render(createElement(FooterZone))

    expect(screen.getByText("Override Market")).toBeInTheDocument()
    expect(screen.getByText(/Override Road/)).toBeInTheDocument()
    expect(screen.getByText(/\+910000000000/)).toBeInTheDocument()
    expect(screen.queryByText(/Flyer Studio/i)).toBeNull()
  })

  it("uses the template accent as the default footer surface with readable text", () => {
    render(createElement(FooterZone))

    expect(screen.getByTestId("zone-footer")).toHaveStyle({
      background: "#7A120F",
      color: "#FFFFFF",
      "--flyer-footer-bg": "#7A120F",
      "--flyer-footer-text": "#FFFFFF",
      "--flyer-footer-accent": "#FFB300",
      "--flyer-accent": "#FFB300",
    })
    expect(screen.getByText("Wide Logo Mart")).toHaveStyle({ color: "#FFB300" })
  })

  it("renders footer background, text, and accent colors from flyer zones", () => {
    const zones = localWeekendZones()
    zones.footer.backgroundColor = "#134E4A"
    zones.footer.textColor = "#FFFFFF"
    zones.footer.footerTextColorOverride = true
    zones.footer.accentColor = "#FDE68A"
    zones.footer.footerAccentColorOverride = true
    useEditorStore.getState().init("footer-color-render-test", zones)

    render(createElement(FooterZone))

    expect(screen.getByTestId("zone-footer")).toHaveStyle({
      background: "#134E4A",
      color: "#FFFFFF",
    })
    expect(screen.getByText("Wide Logo Mart")).toHaveStyle({ color: "#FDE68A" })
  })

  it("uses setup prompts instead of default placeholder store details", () => {
    localStorage.removeItem(STORE_PROFILE_KEY)
    useEditorStore.getState().init("footer-incomplete-profile-test", localWeekendZones())

    render(createElement(FooterZone))

    expect(screen.getByText("Set up store")).toBeInTheDocument()
    expect(screen.getByText(/Add address in Store settings/)).toBeInTheDocument()
    expect(screen.queryByText("My Store")).toBeNull()
    expect(screen.queryByText("+91")).toBeNull()
    expect(screen.queryByText(/Flyer Studio/i)).toBeNull()
  })
})
