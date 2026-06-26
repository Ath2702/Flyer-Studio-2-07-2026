import { fireEvent, render, screen, within } from "@testing-library/react"
import { beforeEach, describe, expect, it } from "vitest"

import { QuickPaletteBar } from "@/components/editor/QuickPaletteBar"
import { useEditorStore } from "@/lib/editor-store"
import { sampleTemplates } from "@/lib/sample-templates"

function zones() {
  return JSON.parse(JSON.stringify(sampleTemplates[0].defaultZones))
}

describe("QuickPaletteBar", () => {
  beforeEach(() => {
    useEditorStore.getState().init("quick-palette-bar-test", zones())
  })

  it("is editor-only chrome that is ignored on export", () => {
    render(<QuickPaletteBar />)
    const bar = screen.getByTestId("quick-palette-bar")
    expect(bar).toHaveAttribute("data-export-ignore", "true")
    expect(bar).toHaveClass("editor-chrome")
  })

  it("sets the grid background as a manual override", () => {
    render(<QuickPaletteBar />)
    const input = within(screen.getByTestId("quick-grid-color")).getByLabelText("Grid background color")
    fireEvent.change(input, { target: { value: "#abcdef" } })

    const grid = useEditorStore.getState().zones?.productGrid
    expect(grid?.productAreaBackground).toBe("#ABCDEF")
    expect(grid?.productAreaBackgroundOverride).toBe(true)
  })

  it("sets the footer background without touching the grid override flag", () => {
    render(<QuickPaletteBar />)
    const input = within(screen.getByTestId("quick-footer-color")).getByLabelText("Footer background color")
    fireEvent.change(input, { target: { value: "#123456" } })

    expect(useEditorStore.getState().zones?.footer.backgroundColor).toBe("#123456")
    expect(useEditorStore.getState().zones?.productGrid.productAreaBackgroundOverride).not.toBe(true)
  })
})
