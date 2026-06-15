import { render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { AILabCreditBadge } from "@/components/ai-lab/AILabCreditBadge"
import { AI_LAB_CREDITS_KEY } from "@/lib/ai-lab/credits"

describe("AILabCreditBadge", () => {
  beforeEach(() => {
    localStorage.clear()
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-06-13T09:00:00+05:30"))
  })

  it("shows remaining daily generations", () => {
    localStorage.setItem(
      AI_LAB_CREDITS_KEY,
      JSON.stringify({
        date: "2026-06-13",
        generations_used: 2,
        generations_limit: 5,
        edits: {},
      })
    )

    render(<AILabCreditBadge language="en" />)

    expect(screen.getByText("3 flyers left today")).toBeInTheDocument()
  })
})
