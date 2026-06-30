import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { FlyerWatermark } from "@/components/editor/canvas/FlyerWatermark"

describe("FlyerWatermark", () => {
  it("renders the repeated Starter watermark over the flyer preview", () => {
    render(<FlyerWatermark visible />)

    const watermark = screen.getByTestId("flyer-watermark")
    const pattern = screen.getByTestId("flyer-watermark-pattern")
    const marks = screen.getAllByText("CREATED WITH FLYER STUDIYO")

    expect(watermark).toBeInTheDocument()
    expect(watermark).toHaveClass("pointer-events-none")
    expect(watermark).toHaveClass("select-none")
    expect(pattern.style.transform).toContain("rotate(-26deg)")
    expect(marks.length).toBeGreaterThanOrEqual(24)
    expect(screen.getAllByTestId("flyer-watermark-text")[0]).toHaveStyle({
      fontSize: "26px",
      fontWeight: "900",
      letterSpacing: "0.11em",
    })
  })

  it("does not render for clean paid plans", () => {
    render(<FlyerWatermark visible={false} />)

    expect(screen.queryByTestId("flyer-watermark")).toBeNull()
  })

  it("is not hidden by export-only editor chrome rules", () => {
    document.body.classList.add("export-rendering")

    render(<FlyerWatermark visible />)

    const watermark = screen.getByTestId("flyer-watermark")

    expect(watermark).toBeInTheDocument()
    expect(watermark).not.toHaveClass("editor-chrome")
    expect(watermark).not.toHaveClass("selection-chrome")
    expect(watermark).not.toHaveClass("add-product-slot")
    expect(watermark).not.toHaveAttribute("data-editor-only")

    document.body.classList.remove("export-rendering")
  })
})
