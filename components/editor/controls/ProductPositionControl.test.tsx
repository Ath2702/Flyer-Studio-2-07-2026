import { fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { ProductPositionControl } from "@/components/editor/controls/ProductPositionControl"

function mockPadRect() {
  const pad = screen.getByTestId("product-position-pad")
  Object.defineProperty(pad, "getBoundingClientRect", {
    configurable: true,
    value: () => ({ left: 0, top: 0, width: 200, height: 100, right: 200, bottom: 100 }),
  })
  return pad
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

describe("ProductPositionControl", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("labels the pad with a blue product image icon so it is not confused with price position", () => {
    render(<ProductPositionControl value={{ x: 0, y: 0 }} onChange={vi.fn()} />)

    const icon = screen.getByTestId("product-position-icon")
    expect(icon).toBeInTheDocument()
    expect(icon).toHaveClass("text-[#00AEEF]")
  })

  it("supports pointerdown anywhere inside the pad and captures the pointer", () => {
    const onChange = vi.fn()
    render(<ProductPositionControl value={{ x: 0, y: 0 }} onChange={onChange} />)

    const pad = mockPadRect()
    const setPointerCapture = vi.fn()
    const releasePointerCapture = vi.fn()
    Object.assign(pad, { setPointerCapture, releasePointerCapture })

    fireEvent.pointerDown(pad, { clientX: 200, clientY: 0, pointerId: 4 })
    fireEvent.pointerUp(pad, { clientX: 200, clientY: 0, pointerId: 4 })

    expect(setPointerCapture).toHaveBeenCalledWith(4)
    expect(releasePointerCapture).toHaveBeenCalledWith(4)
    expect(onChange).toHaveBeenLastCalledWith({ x: 20, y: -20 })
  })

  it("drags smoothly to corners and back while the product card stays conceptually fixed", () => {
    const flushAnimationFrame = mockAnimationFrame()
    const onChange = vi.fn()
    render(<ProductPositionControl value={{ x: 0, y: 0 }} onChange={onChange} />)

    const pad = mockPadRect()
    Object.assign(pad, { setPointerCapture: vi.fn(), releasePointerCapture: vi.fn() })

    fireEvent.pointerDown(pad, { clientX: 100, clientY: 50, pointerId: 8 })
    fireEvent.pointerMove(pad, { clientX: 200, clientY: 0, pointerId: 8 })
    flushAnimationFrame()
    expect(onChange).toHaveBeenLastCalledWith({ x: 20, y: -20 })

    fireEvent.pointerMove(pad, { clientX: 0, clientY: 100, pointerId: 8 })
    flushAnimationFrame()
    expect(onChange).toHaveBeenLastCalledWith({ x: -20, y: 20 })

    fireEvent.pointerUp(pad, { clientX: 0, clientY: 100, pointerId: 8 })
    expect(onChange).toHaveBeenLastCalledWith({ x: -20, y: 20 })
  })

  it("keeps the thumb from blocking pad pointer events", () => {
    const onChange = vi.fn()
    render(<ProductPositionControl value={{ x: 0, y: 0 }} onChange={onChange} />)

    expect(screen.getByTestId("product-position-dot")).toHaveClass("pointer-events-none")
  })

  it("resets to x=0/y=0 immediately and updates the rendered state", () => {
    const flushAnimationFrame = mockAnimationFrame()
    const onChange = vi.fn()
    render(<ProductPositionControl value={{ x: 12, y: -8 }} onChange={onChange} />)

    const pad = mockPadRect()
    Object.assign(pad, { setPointerCapture: vi.fn(), releasePointerCapture: vi.fn() })
    fireEvent.pointerDown(pad, { clientX: 200, clientY: 100, pointerId: 10 })
    fireEvent.pointerMove(pad, { clientX: 0, clientY: 0, pointerId: 10 })
    flushAnimationFrame()

    const reset = screen.getByRole("button", { name: "Reset product image position" })
    expect(reset).toHaveTextContent("")
    fireEvent.click(reset)

    expect(onChange).toHaveBeenLastCalledWith({ x: 0, y: 0 })
    expect(screen.getByTestId("product-position-pad")).toHaveAttribute("aria-valuetext", "0 percent right, 0 percent down")
  })
})
