import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { PricePositionControl } from "@/components/editor/controls/PricePositionControl"

function mockPadRect() {
  const pad = screen.getByTestId("price-position-pad")
  Object.defineProperty(pad, "getBoundingClientRect", {
    configurable: true,
    value: () => ({ left: 10, top: 20, width: 200, height: 100, right: 210, bottom: 120 }),
  })
  return pad
}

describe("PricePositionControl", () => {
  it("labels the pad with a yellow price-tag icon so it is not confused with product position", () => {
    render(<PricePositionControl value={{ x: 0, y: 0 }} onChange={vi.fn()} />)

    const icon = screen.getByTestId("price-position-icon")
    expect(icon).toBeInTheDocument()
    expect(icon).toHaveClass("text-[#F59E0B]")
  })

  it("keeps the compact single-square UI without presets and uses an icon-only reset", () => {
    const onChange = vi.fn()
    const onReset = vi.fn()
    render(<PricePositionControl value={{ x: 0, y: 0 }} onChange={onChange} onReset={onReset} />)

    expect(screen.queryByLabelText("Quick price positions")).not.toBeInTheDocument()
    const reset = screen.getByRole("button", { name: "Reset price position" })
    expect(reset).toHaveTextContent("")
    expect(screen.getByTestId("price-position-pad")).toHaveClass("h-24")
    expect(screen.getByTestId("price-position-dot")).toHaveTextContent("")
  })

  it("shows the default stacked price location when the flyer has no explicit price position", () => {
    render(<PricePositionControl value={undefined} onChange={vi.fn()} />)

    const dot = screen.getByTestId("price-position-dot")
    expect(dot).toHaveStyle({ left: "8%", top: "24%" })
    expect(screen.getByText("8%, 24%")).toBeInTheDocument()
  })

  it("clicking the preview square updates and clamps the position", () => {
    const onChange = vi.fn()
    render(<PricePositionControl value={{ x: 0, y: 0 }} onChange={onChange} />)

    const pad = mockPadRect()
    fireEvent.pointerDown(pad, { clientX: 110, clientY: 70, pointerId: 1 })

    expect(onChange).toHaveBeenLastCalledWith({ x: 50, y: 50 })

    fireEvent.pointerDown(pad, { clientX: -50, clientY: 220, pointerId: 2 })

    expect(onChange).toHaveBeenLastCalledWith({ x: 0, y: 100 })
  })

  it("drags smoothly with pointer capture and commits the final position", () => {
    const onChange = vi.fn()
    render(<PricePositionControl value={{ x: 20, y: 20 }} onChange={onChange} />)

    const pad = mockPadRect()
    const setPointerCapture = vi.fn()
    const releasePointerCapture = vi.fn()
    Object.assign(pad, { setPointerCapture, releasePointerCapture })

    fireEvent.pointerDown(pad, { clientX: 50, clientY: 40, pointerId: 7 })
    fireEvent.pointerMove(pad, { clientX: 170, clientY: 95, pointerId: 7 })
    fireEvent.pointerUp(pad, { clientX: 170, clientY: 95, pointerId: 7 })

    expect(setPointerCapture).toHaveBeenCalledWith(7)
    expect(releasePointerCapture).toHaveBeenCalledWith(7)
    expect(onChange).toHaveBeenLastCalledWith({ x: 80, y: 75 })
  })

  it("resets to the unset stacked default without committing an explicit position", () => {
    const onChange = vi.fn()
    const onReset = vi.fn()
    render(<PricePositionControl value={{ x: 66, y: 77 }} onChange={onChange} onReset={onReset} />)

    fireEvent.click(screen.getByRole("button", { name: "Reset price position" }))

    expect(onReset).toHaveBeenCalledTimes(1)
    expect(onChange).not.toHaveBeenCalled()
    expect(screen.getByTestId("price-position-dot")).toHaveStyle({ left: "8%", top: "24%" })
  })
})
