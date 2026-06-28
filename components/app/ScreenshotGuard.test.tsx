import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { ScreenshotGuard } from "@/components/app/ScreenshotGuard"

describe("ScreenshotGuard", () => {
  it("renders children inside the screenshot guard container", () => {
    render(
      <ScreenshotGuard>
        <span>Protected flyer</span>
      </ScreenshotGuard>
    )

    expect(screen.getByText("Protected flyer")).toBeInTheDocument()
    expect(screen.getByText("Protected flyer").closest(".screenshot-guard")).not.toBeNull()
  })
})
