import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { BadgePositionControl } from "@/components/editor/controls/BadgePositionControl"

function mockPadRect() {
  const pad = screen.getByTestId("badge-position-pad")
  Object.defineProperty(pad, "getBoundingClientRect", {
    configurable: true,
    value: () => ({ left: 10, top: 20, width: 200, height: 100, right: 210, bottom: 120 }),
  })
  return pad
}

describe("BadgePositionControl", () => {
  it("uses the offer-badge purple accent instead of the price-control yellow", () => {
    render(<BadgePositionControl value={{ x: 0, y: 0 }} onChange={vi.fn()} />)

    expect(screen.getByTestId("badge-position-icon")).toHaveClass("text-[#4B1D83]")
    expect(screen.getByTestId("badge-position-dot")).toHaveClass("bg-[#4B1D83]")
    const reset = screen.getByRole("button", { name: "Reset badge position" })
    expect(reset).toHaveTextContent("")
  })

  it("shows the default top-right badge location when unset", () => {
    render(<BadgePositionControl value={undefined} onChange={vi.fn()} />)

    expect(screen.getByTestId("badge-position-dot")).toHaveStyle({ left: "92%", top: "12%" })
    expect(screen.getByText("92%, 12%")).toBeInTheDocument()
  })

  it("clicking the preview square updates and clamps the offer badge position", () => {
    const onChange = vi.fn()
    render(<BadgePositionControl value={{ x: 0, y: 0 }} onChange={onChange} />)

    const pad = mockPadRect()
    fireEvent.pointerDown(pad, { clientX: 110, clientY: 70, pointerId: 1 })

    expect(onChange).toHaveBeenLastCalledWith({ x: 50, y: 50 })

    fireEvent.pointerDown(pad, { clientX: -50, clientY: 220, pointerId: 2 })

    expect(onChange).toHaveBeenLastCalledWith({ x: 0, y: 100 })
  })

  it("resets to the unset top-right default without committing an explicit position", () => {
    const onChange = vi.fn()
    const onReset = vi.fn()
    render(<BadgePositionControl value={{ x: 15, y: 80 }} onChange={onChange} onReset={onReset} />)

    fireEvent.click(screen.getByRole("button", { name: "Reset badge position" }))

    expect(onReset).toHaveBeenCalledTimes(1)
    expect(onChange).not.toHaveBeenCalled()
    expect(screen.getByTestId("badge-position-dot")).toHaveStyle({ left: "92%", top: "12%" })
  })
})
