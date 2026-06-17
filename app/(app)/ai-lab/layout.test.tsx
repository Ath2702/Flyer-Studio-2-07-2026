import { render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import AILabLayout from "@/app/(app)/ai-lab/layout"

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("AI Lab route gate", () => {
  it("shows the Coming soon page (not the real feature) when disabled", () => {
    vi.stubEnv("NEXT_PUBLIC_AI_LAB_ENABLED", "")
    vi.stubEnv("NEXT_PUBLIC_DEV_PREVIEW", "")
    render(<AILabLayout>{<div data-testid="real-ai-lab-page">real page</div>}</AILabLayout>)
    expect(screen.getByTestId("ai-lab-coming-soon")).toBeInTheDocument()
    expect(screen.queryByTestId("real-ai-lab-page")).not.toBeInTheDocument()
  })

  it("renders the real page when enabled", () => {
    vi.stubEnv("NEXT_PUBLIC_AI_LAB_ENABLED", "1")
    render(<AILabLayout>{<div data-testid="real-ai-lab-page">real page</div>}</AILabLayout>)
    expect(screen.getByTestId("real-ai-lab-page")).toBeInTheDocument()
    expect(screen.queryByTestId("ai-lab-coming-soon")).not.toBeInTheDocument()
  })
})
