import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { DesktopAppSidebar } from "@/components/app/AppNav"

vi.mock("next/navigation", () => ({
  usePathname: () => "/studio/demo",
}))

vi.mock("@/lib/supabase/client", () => ({
  getBrowserSupabase: () => null,
}))

describe("DesktopAppSidebar", () => {
  it("keeps the Flyer Studio outline mark visible when collapsed", () => {
    render(<DesktopAppSidebar collapsed />)

    expect(screen.getByRole("complementary")).toHaveAttribute("data-collapsed", "true")
    expect(screen.getByAltText("Flyer Studio")).toHaveAttribute("src", expect.stringContaining("flyer-studio-mark-outline"))
  })

  it("orders the main workflow nav for flyer creation", () => {
    render(<DesktopAppSidebar />)

    const labels = screen.getAllByRole("link").map((link) => link.textContent)
    expect(labels).toEqual(["AI Lab", "Templates", "Baskets", "Inventory", "Library", "My Flyers", "Store", "Billing"])
  })
})
