import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { StoreOnboardingWizard } from "@/components/onboarding/StoreOnboardingWizard"

describe("StoreOnboardingWizard", () => {
  it("clamps the mobile number input to 10 digits while typing", () => {
    render(<StoreOnboardingWizard initialStore={null} />)

    fireEvent.change(screen.getByLabelText("Store Name"), {
      target: { value: "Fresh City Mart" },
    })
    fireEvent.click(screen.getByRole("button", { name: "Next" }))

    const mobile = screen.getByLabelText("Mobile Number") as HTMLInputElement
    fireEvent.change(mobile, {
      target: { value: "635476341100000000" },
    })

    expect(mobile.value).toBe("6354763411")
  })
})
