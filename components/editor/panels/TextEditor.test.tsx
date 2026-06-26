import { fireEvent, render, screen } from "@testing-library/react"
import { createElement } from "react"
import { beforeEach, describe, expect, it } from "vitest"

import { TextEditor } from "@/components/editor/panels/TextEditor"
import { useEditorStore } from "@/lib/editor-store"
import { sampleTemplates } from "@/lib/sample-templates"

function designedWeekendZones() {
  const zones = JSON.parse(JSON.stringify(sampleTemplates[0].defaultZones))
  zones.templateSlug = "weekend-big-deals"
  zones.hero.hero_mode = "designed_image"
  zones.hero.show_headline_overlay = false
  zones.hero.show_subheadline_overlay = false
  zones.hero.show_date_badge = false
  zones.hero.show_logo_placeholder = true
  return zones
}

describe("TextEditor", () => {
  beforeEach(() => {
    useEditorStore.getState().init("text-editor-test", designedWeekendZones())
  })

  it("explains that designed hero images disable text overlays by default", () => {
    render(createElement(TextEditor))

    expect(screen.getByText("This hero image already contains designed text. Font controls apply only to editable overlays.")).toBeInTheDocument()
    expect(screen.queryByLabelText("Headline")).toBeNull()
    expect(screen.getByText("Enable headline overlay")).toBeInTheDocument()
    expect(screen.getByText("Enable subheadline overlay")).toBeInTheDocument()
    expect(screen.queryByText("Enable date badge")).toBeNull()
    expect(screen.queryByText("Font family")).toBeNull()
  }, 15000)

  it("stores font family, weight, color, alignment, letter spacing, and shadow on editable overlays", () => {
    const zones = designedWeekendZones()
    zones.hero.show_headline_overlay = true
    useEditorStore.getState().init("text-style-test", zones)
    render(createElement(TextEditor))

    fireEvent.click(screen.getByText("Poppins"))
    fireEvent.click(screen.getByText("Medium"))
    fireEvent.click(screen.getByText("700"))
    fireEvent.change(screen.getByLabelText("Text color swatch"), { target: { value: "#123456" } })
    fireEvent.click(screen.getByText("Center"))
    fireEvent.keyDown(screen.getByTestId("slider-letter-spacing"), { key: "ArrowRight" })
    fireEvent.click(screen.getByRole("switch", { name: "Text shadow" }))

    expect(useEditorStore.getState().zones?.hero).toMatchObject({
      textFontFamily: "Poppins",
      textSize: "medium",
      textFontWeight: "700",
      textColor: "#123456",
      textAlign: "center",
      textLetterSpacing: 1,
      textShadow: false,
    })
    expect(JSON.parse(localStorage.getItem("shelfsnap_flyer_zones_v1:text-style-test") ?? "{}").hero).toMatchObject({
      textFontFamily: "Poppins",
      textFontWeight: "700",
      textLetterSpacing: 1,
      textShadow: false,
    })
  }, 15000)

  it("lets users manually enable and edit designed hero overlay text later", () => {
    render(createElement(TextEditor))

    expect(screen.queryByLabelText("Headline")).toBeNull()

    fireEvent.click(screen.getByRole("switch", { name: "Enable headline overlay" }))
    fireEvent.change(screen.getByLabelText("Headline"), { target: { value: "Manual headline" } })

    expect(useEditorStore.getState().zones?.hero.show_headline_overlay).toBe(true)
    expect(useEditorStore.getState().zones?.copyOverrides?.["en:hero.headline"]).toBe("Manual headline")
  }, 15000)

  it("uses one clear Date badge workflow and hides style controls while off", () => {
    render(createElement(TextEditor))

    expect(screen.getByTestId("date-badge-title")).toHaveClass("text-emerald-600")
    expect(screen.getAllByText("Date badge").length).toBeGreaterThanOrEqual(2)
    expect(screen.getByRole("switch", { name: "Date badge" })).toHaveTextContent("OFF")
    expect(screen.queryByText("Show Date Container")).toBeNull()
    expect(screen.queryByText("Enable date badge")).toBeNull()
    expect(screen.queryByLabelText("Date text")).toBeNull()
    expect(screen.queryByText("Date position")).toBeNull()
    expect(screen.getByText("Turn on Date badge to edit date style.")).toBeInTheDocument()
  }, 15000)

  it("uses an emerald icon label for footer terms", () => {
    render(createElement(TextEditor))

    expect(screen.getByTestId("footer-terms-title")).toHaveClass("text-emerald-600")
    expect(screen.getByLabelText("Footer terms")).toBeInTheDocument()
  }, 15000)

  it("shows date text and style controls when Date badge is on", () => {
    render(createElement(TextEditor))

    fireEvent.click(screen.getByRole("switch", { name: "Date badge" }))

    expect(screen.getByRole("switch", { name: "Date badge" })).toHaveTextContent("ON")
    expect(screen.getByText("Date range")).toBeInTheDocument()
    expect(screen.getByTestId("date-type-week")).toBeInTheDocument()
    expect(screen.getByTestId("date-badge-preview")).toBeInTheDocument()
    expect(screen.getByText("Date position")).toBeInTheDocument()
    expect(screen.getByText("Background color")).toBeInTheDocument()
    expect(screen.getAllByText("Text color").length).toBeGreaterThan(0)
    expect(screen.getByText("Radius")).toBeInTheDocument()
    expect(screen.getByText("Opacity")).toBeInTheDocument()
    expect(screen.getAllByText("Font size").length).toBeGreaterThan(0)
  }, 15000)

  it("resets date style sliders independently", () => {
    const zones = designedWeekendZones()
    zones.hero.show_date_badge = true
    zones.hero.dateBadgeVisible = true
    zones.hero.date_container = {
      enabled: true,
      text: "25th Feb - 02th Mar 2024",
      position: "bottom-center",
      background_color: "#FFD700",
      text_color: "#111827",
      radius: 42,
      opacity: 0.55,
      font_size: 24,
    }
    useEditorStore.getState().init("date-reset-test", zones)

    render(createElement(TextEditor))

    fireEvent.click(screen.getByTestId("reset-date-radius"))
    expect(useEditorStore.getState().zones?.hero.date_container?.radius).toBe(999)
    expect(useEditorStore.getState().zones?.hero.date_container?.opacity).toBe(0.55)
    expect(useEditorStore.getState().zones?.hero.date_container?.font_size).toBe(24)

    fireEvent.click(screen.getByTestId("reset-date-opacity"))
    expect(useEditorStore.getState().zones?.hero.date_container?.opacity).toBe(1)
    expect(useEditorStore.getState().zones?.hero.date_container?.font_size).toBe(24)

    fireEvent.click(screen.getByTestId("reset-date-font-size"))
    expect(useEditorStore.getState().zones?.hero.date_container?.font_size).toBe(14)
  }, 15000)
})
