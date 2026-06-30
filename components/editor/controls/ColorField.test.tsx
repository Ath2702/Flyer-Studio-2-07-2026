import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { ColorField } from "@/components/editor/controls/ColorField"

describe("ColorField", () => {
  it("does not let touch/click events bubble from the swatch into canvas handlers", () => {
    const onParentPointerDown = vi.fn()
    const onParentClick = vi.fn()

    render(
      <div onPointerDown={onParentPointerDown} onClick={onParentClick}>
        <ColorField label="Grid color" value="#112233" onChange={() => undefined} />
      </div>
    )

    const swatch = screen.getByRole("button", { name: "Grid color picker" })
    fireEvent.pointerDown(swatch)
    fireEvent.click(swatch)

    expect(onParentPointerDown).not.toHaveBeenCalled()
    expect(onParentClick).not.toHaveBeenCalled()
  })

  it("uses the browser eyedropper to commit a picked screen color", async () => {
    const onChange = vi.fn()
    const eyedropperOpen = vi.fn().mockResolvedValue({ sRGBHex: "#aabbcc" })
    vi.stubGlobal("EyeDropper", class {
      open = eyedropperOpen
    })

    render(<ColorField label="Footer background color" value="#112233" onChange={onChange} />)

    fireEvent.click(screen.getByRole("button", { name: "Footer background color picker" }))
    fireEvent.click(screen.getByRole("button", { name: "Pick color from screen" }))

    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith("#AABBCC")
    })
  })
})
