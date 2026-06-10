import { render, screen } from "@testing-library/react"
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

    expect(screen.getByText("This hero image already contains the headline. Text overlay is disabled for this template.")).toBeInTheDocument()
    expect(screen.queryByLabelText("Headline")).toBeNull()
    expect(screen.getByText("Enable headline overlay")).toBeInTheDocument()
    expect(screen.getByText("Enable subheadline overlay")).toBeInTheDocument()
    expect(screen.getByText("Enable date badge")).toBeInTheDocument()
  })

  it("renders full date container controls for designed hero images", () => {
    render(createElement(TextEditor))

    expect(screen.getByText("DATE CONTAINER")).toBeInTheDocument()
    expect(screen.getByText("Show Date Container")).toBeInTheDocument()
    expect(screen.getByLabelText("Date Text")).toBeInTheDocument()
    expect(screen.getByText("Date position")).toBeInTheDocument()
    expect(screen.getByText("Background color")).toBeInTheDocument()
    expect(screen.getAllByText("Text color").length).toBeGreaterThan(0)
    expect(screen.getByText("Radius")).toBeInTheDocument()
    expect(screen.getByText("Opacity")).toBeInTheDocument()
    expect(screen.getAllByText("Font size").length).toBeGreaterThan(0)
  })
})
