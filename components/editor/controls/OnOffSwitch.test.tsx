import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { OnOffSwitch } from "@/components/editor/controls/OnOffSwitch"

describe("OnOffSwitch", () => {
  it("renders a clear ON state with accessible switch semantics", () => {
    render(<OnOffSwitch checked label="Date badge" onCheckedChange={() => undefined} />)

    const toggle = screen.getByRole("switch", { name: "Date badge" })
    const knob = toggle.querySelector('[aria-hidden="true"]')
    expect(toggle).toHaveAttribute("aria-checked", "true")
    expect(toggle).toHaveTextContent("ON")
    expect(toggle).toHaveClass("bg-[#10B981]")
    expect(knob).toHaveClass("left-1", "translate-x-[34px]", "bg-white")
  })

  it("renders a clear OFF state and toggles on click", () => {
    const onCheckedChange = vi.fn()
    render(<OnOffSwitch checked={false} label="Date badge" onCheckedChange={onCheckedChange} />)

    const toggle = screen.getByRole("switch", { name: "Date badge" })
    const knob = toggle.querySelector('[aria-hidden="true"]')
    expect(toggle).toHaveAttribute("aria-checked", "false")
    expect(toggle).toHaveTextContent("OFF")
    expect(toggle).toHaveClass("bg-[#EF4444]")
    expect(knob).toHaveClass("left-1", "translate-x-0", "bg-white")

    fireEvent.click(toggle)

    expect(onCheckedChange).toHaveBeenCalledWith(true)
  })
})
