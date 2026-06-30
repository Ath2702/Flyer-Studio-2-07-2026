import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { QuickPaletteBar } from "@/components/editor/QuickPaletteBar"
import { useEditorStore } from "@/lib/editor-store"
import { sampleTemplates } from "@/lib/sample-templates"

function zones() {
  return JSON.parse(JSON.stringify(sampleTemplates[0].defaultZones))
}

function mockAnimationFrame() {
  const callbacks: FrameRequestCallback[] = []
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    callbacks.push(callback)
    return callbacks.length
  })
  vi.stubGlobal("cancelAnimationFrame", vi.fn())

  return () => {
    const pending = callbacks.splice(0)
    pending.forEach((callback) => callback(0))
  }
}

describe("QuickPaletteBar", () => {
  beforeEach(() => {
    useEditorStore.getState().init("quick-palette-bar-test", zones())
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it("is editor-only chrome that is ignored on export", () => {
    render(<QuickPaletteBar />)
    const bar = screen.getByTestId("quick-palette-bar")
    expect(bar).toHaveAttribute("data-export-ignore", "true")
    expect(bar).toHaveClass("editor-chrome")
  })

  it("sets the grid background as a manual override", () => {
    render(<QuickPaletteBar />)
    fireEvent.click(within(screen.getByTestId("quick-grid-color")).getByLabelText("Grid background color"))
    const input = screen.getByLabelText("Grid background color picker")
    fireEvent.change(input, { target: { value: "#abcdef" } })

    const grid = useEditorStore.getState().zones?.productGrid
    expect(grid?.productAreaBackground).toBe("#ABCDEF")
    expect(grid?.productAreaBackgroundOverride).toBe(true)
  })

  it("opens the react-colorful grid picker from the tablet-sized swatch button", () => {
    render(<QuickPaletteBar />)

    const toggle = screen.getByTestId("quick-grid-color-toggle")
    fireEvent.pointerDown(toggle)
    fireEvent.click(toggle)

    expect(document.querySelector(".react-colorful")).toBeInTheDocument()
  })

  it("opens the react-colorful footer picker from the tablet-sized swatch button", () => {
    render(<QuickPaletteBar />)

    const toggle = screen.getByTestId("quick-footer-color-toggle")
    fireEvent.pointerDown(toggle)
    fireEvent.click(toggle)

    expect(document.querySelector(".react-colorful")).toBeInTheDocument()
  })

  it("coalesces live grid color previews to one animation frame", () => {
    const flushAnimationFrame = mockAnimationFrame()
    render(<QuickPaletteBar />)
    fireEvent.click(within(screen.getByTestId("quick-grid-color")).getByLabelText("Grid background color"))
    const input = screen.getByLabelText("Grid background color picker")

    fireEvent.input(input, { target: { value: "#111111" } })
    fireEvent.input(input, { target: { value: "#222222" } })
    fireEvent.input(input, { target: { value: "#333333" } })

    expect(useEditorStore.getState().zones?.productGrid.productAreaBackground).not.toBe("#333333")

    act(() => {
      flushAnimationFrame()
    })

    expect(useEditorStore.getState().zones?.productGrid.productAreaBackground).toBe("#333333")
    expect(useEditorStore.getState().zones?.productGrid.productAreaBackgroundOverride).toBe(true)

    fireEvent.change(input, { target: { value: "#333333" } })

    expect(useEditorStore.getState().zones?.productGrid.productAreaBackground).toBe("#333333")
  })

  it("sets the footer background without touching the grid override flag", () => {
    render(<QuickPaletteBar />)
    fireEvent.click(within(screen.getByTestId("quick-footer-color")).getByLabelText("Footer background color"))
    const input = screen.getByLabelText("Footer background color picker")
    fireEvent.change(input, { target: { value: "#123456" } })

    expect(useEditorStore.getState().zones?.footer.backgroundColor).toBe("#123456")
    expect(useEditorStore.getState().zones?.productGrid.productAreaBackgroundOverride).not.toBe(true)
  })

  it("toggles grid editing mode from the bar", () => {
    render(<QuickPaletteBar />)
    expect(useEditorStore.getState().isGridEditing).toBe(false)

    fireEvent.click(screen.getByTestId("quick-grid-edit-toggle"))
    expect(useEditorStore.getState().isGridEditing).toBe(true)

    fireEvent.click(screen.getByTestId("quick-grid-edit-toggle"))
    expect(useEditorStore.getState().isGridEditing).toBe(false)
  })

  it("collapses and expands the colour section via the COLOR toggle", () => {
    render(<QuickPaletteBar />)
    expect(screen.getByTestId("quick-grid-color")).toBeInTheDocument()

    fireEvent.click(screen.getByTestId("quick-palette-color-toggle"))
    expect(screen.queryByTestId("quick-grid-color")).toBeNull()
    expect(screen.queryByTestId("quick-footer-color")).toBeNull()
    // The grid-edit toggle stays available even when colours are collapsed.
    expect(screen.getByTestId("quick-grid-edit-toggle")).toBeInTheDocument()

    fireEvent.click(screen.getByTestId("quick-palette-color-toggle"))
    expect(screen.getByTestId("quick-grid-color")).toBeInTheDocument()
  })

  it("resets grid & footer back to the auto palette (clears the manual override)", () => {
    render(<QuickPaletteBar />)
    // Make a manual grid override first.
    fireEvent.click(within(screen.getByTestId("quick-grid-color")).getByLabelText("Grid background color"))
    fireEvent.change(screen.getByLabelText("Grid background color picker"), {
      target: { value: "#abcdef" },
    })
    expect(useEditorStore.getState().zones?.productGrid.productAreaBackgroundOverride).toBe(true)

    fireEvent.click(screen.getByTestId("quick-palette-reset"))

    expect(useEditorStore.getState().zones?.productGrid.productAreaBackgroundOverride).toBe(false)
    expect(useEditorStore.getState().zones?.productGrid.productAreaBackground).not.toBe("#ABCDEF")
  })

  it("shows a hex fallback control for tablet and mobile color editing", () => {
    render(<QuickPaletteBar />)
    fireEvent.click(within(screen.getByTestId("quick-grid-color")).getByLabelText("Grid background color"))

    const hex = screen.getByLabelText("Grid background color hex")
    fireEvent.change(hex, { target: { value: "#445566" } })
    fireEvent.click(screen.getByRole("button", { name: "Done" }))

    const grid = useEditorStore.getState().zones?.productGrid
    expect(grid?.productAreaBackground).toBe("#445566")
    expect(grid?.productAreaBackgroundOverride).toBe(true)
  })

  it("uses the browser eyedropper to pick a grid color from the screen", async () => {
    const eyedropperOpen = vi.fn().mockResolvedValue({ sRGBHex: "#905003" })
    vi.stubGlobal("EyeDropper", class {
      open = eyedropperOpen
    })

    render(<QuickPaletteBar />)
    fireEvent.click(within(screen.getByTestId("quick-grid-color")).getByLabelText("Grid background color"))
    fireEvent.click(screen.getByRole("button", { name: "Pick color from screen" }))

    await waitFor(() => {
      expect(useEditorStore.getState().zones?.productGrid.productAreaBackground).toBe("#905003")
    })
    expect(useEditorStore.getState().zones?.productGrid.productAreaBackgroundOverride).toBe(true)
  })
})
