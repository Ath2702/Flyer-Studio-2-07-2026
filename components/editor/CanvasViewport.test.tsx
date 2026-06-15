import { fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { calculateCanvasFit, CanvasViewport } from "@/components/editor/CanvasViewport"

describe("CanvasViewport", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "ResizeObserver",
      class ResizeObserver {
        observe() {}
        unobserve() {}
        disconnect() {}
      }
    )
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("scales the unmodified flyer canvas into the available padded viewport", () => {
    const fit = calculateCanvasFit({
      viewportWidth: 1000,
      viewportHeight: 900,
      canvasWidth: 794,
      canvasHeight: 1123,
      padding: 24,
    })

    expect(fit.scale).toBeCloseTo(852 / 1123, 4)
    expect(fit.displayWidth).toBeCloseTo(794 * (852 / 1123), 4)
    expect(fit.displayHeight).toBeCloseTo(852, 4)
  })

  it("does not scale the flyer above its actual export size", () => {
    const fit = calculateCanvasFit({
      viewportWidth: 1600,
      viewportHeight: 1600,
      canvasWidth: 794,
      canvasHeight: 1123,
      padding: 24,
    })

    expect(fit.scale).toBe(1)
    expect(fit.displayWidth).toBe(794)
    expect(fit.displayHeight).toBe(1123)
  })

  it("can fit by width when the user wants to inspect product details", () => {
    const fit = calculateCanvasFit({
      viewportWidth: 620,
      viewportHeight: 400,
      canvasWidth: 794,
      canvasHeight: 1123,
      padding: 16,
      viewMode: "fit-width",
    })

    expect(fit.scale).toBeCloseTo(588 / 794, 4)
    expect(fit.displayWidth).toBeCloseTo(588, 4)
    expect(fit.displayHeight).toBeGreaterThan(400)
  })

  it("supports a 100% view without changing the export canvas dimensions", () => {
    const fit = calculateCanvasFit({
      viewportWidth: 620,
      viewportHeight: 400,
      canvasWidth: 794,
      canvasHeight: 1123,
      padding: 16,
      viewMode: "actual-size",
    })

    expect(fit.scale).toBe(1)
    expect(fit.displayWidth).toBe(794)
    expect(fit.displayHeight).toBe(1123)
  })

  it("clamps manual zoom while leaving fit-page free to shrink below the readable floor", () => {
    const tinyFit = calculateCanvasFit({
      viewportWidth: 360,
      viewportHeight: 420,
      canvasWidth: 794,
      canvasHeight: 1123,
      padding: 16,
      minScale: 0.48,
    })
    const manualFit = calculateCanvasFit({
      viewportWidth: 620,
      viewportHeight: 400,
      canvasWidth: 794,
      canvasHeight: 1123,
      padding: 16,
      viewMode: "manual",
      manualScale: 1.4,
      maxScale: 1,
    })

    expect(tinyFit.scale).toBeLessThan(0.48)
    expect(manualFit.scale).toBe(1)
  })

  it("reserves bottom chrome space when fitting the full flyer page", () => {
    const fit = calculateCanvasFit({
      viewportWidth: 900,
      viewportHeight: 700,
      canvasWidth: 794,
      canvasHeight: 1123,
      padding: 16,
      bottomReservedSpace: 80,
    })

    expect(fit.scale).toBeCloseTo(668 / 1123, 4)
    expect(fit.displayHeight).toBeCloseTo(668, 4)
  })

  it("uses bottom chrome space as scroll clearance instead of shrinking the flyer", () => {
    const fitWithoutChrome = calculateCanvasFit({
      viewportWidth: 900,
      viewportHeight: 700,
      canvasWidth: 794,
      canvasHeight: 1123,
      padding: 16,
    })
    const fitWithChrome = calculateCanvasFit({
      viewportWidth: 900,
      viewportHeight: 700,
      canvasWidth: 794,
      canvasHeight: 1123,
      padding: 16,
      bottomReservedSpace: 80,
    })

    expect(fitWithChrome.scale).toBeCloseTo(fitWithoutChrome.scale, 4)
    expect(fitWithChrome.displayHeight).toBeCloseTo(fitWithoutChrome.displayHeight, 4)
  })

  it("keeps zoom controls pointer-safe outside the scrollable flyer hit area", () => {
    render(
      <div className="h-[400px]">
        <CanvasViewport canvasWidth={794} canvasHeight={1123} padding={16}>
          <div data-testid="mock-flyer-canvas" />
        </CanvasViewport>
      </div>
    )

    const scrollContainer = screen.getByTestId("canvas-scroll-container")
    const chrome = screen.getByTestId("canvas-zoom-controls")

    expect(scrollContainer).toHaveStyle({ paddingBottom: "96px" })
    expect(chrome.parentElement).toHaveClass("pointer-events-none", "z-30")
    expect(chrome).toHaveClass("pointer-events-auto")
    expect(chrome).not.toHaveClass("z-40")
    expect(screen.getByTestId("canvas-fit-width")).toHaveClass("2xl:inline-flex")
    expect(screen.getByTestId("canvas-actual-size")).toHaveClass("2xl:inline-flex")
  })

  it("updates visual zoom smoothly without changing the export canvas dimensions", () => {
    render(
      <div className="h-[700px] w-[900px]">
        <CanvasViewport canvasWidth={794} canvasHeight={1123} padding={16}>
          <div id="flyer-canvas" data-testid="mock-flyer-canvas" style={{ width: 794, height: 1123 }} />
        </CanvasViewport>
      </div>
    )

    const scaledLayer = screen.getByTestId("mock-flyer-canvas").parentElement!

    fireEvent.click(screen.getByTestId("canvas-zoom-in"))

    expect(scaledLayer).toHaveAttribute("data-canvas-scale")
    expect(Number(scaledLayer.dataset.canvasScale)).toBeGreaterThan(0)
    expect(scaledLayer).toHaveClass("transition-transform")
    expect(scaledLayer).toHaveStyle({ width: "794px", height: "1123px", transformOrigin: "top left" })
    expect(screen.getByTestId("mock-flyer-canvas")).toHaveStyle({ width: "794px", height: "1123px" })
  })
})
