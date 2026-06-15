import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { LanguagePicker } from "@/components/ai-lab/LanguagePicker"

describe("LanguagePicker", () => {
  it("renders region-aware language pills and emits changes", () => {
    const onChange = vi.fn()

    render(<LanguagePicker countryCode="IN" value="en" onChange={onChange} />)

    expect(screen.getByRole("button", { name: "English" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "हिन्दी" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "मराठी" })).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "हिन्दी" }))

    expect(onChange).toHaveBeenCalledWith("hi")
  })
})
