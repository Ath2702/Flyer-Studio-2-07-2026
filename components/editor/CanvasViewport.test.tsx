import { describe, expect, it } from "vitest"

import { calculateCanvasFit } from "@/components/editor/CanvasViewport"

describe("CanvasViewport", () => {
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
})
