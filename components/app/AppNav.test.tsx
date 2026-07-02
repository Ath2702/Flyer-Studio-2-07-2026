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
  it("keeps the Flyer Studiyo outline mark visible when collapsed", () => {
    render(<DesktopAppSidebar collapsed />)

    expect(screen.getByRole("complementary")).toHaveAttribute("data-collapsed", "true")
    // The brand mark is now the inline-SVG <FlyerStudioLogo> component, which exposes
    // the brand name as sr-only text (no raw <img alt>).
    expect(screen.getByText("Flyer Studiyo")).toBeInTheDocument()
  })

  it("orders the main workflow nav for flyer creation", () => {
    render(<DesktopAppSidebar />)

    const labels = screen.getAllByRole("link").map((link) => link.textContent)
    expect(labels).toEqual(["AI Lab", "Templates", "Baskets", "Inventory", "Library", "My Flyers", "Store", "Billing"])
  })

  it("hides the AI Lab link when the feature is disabled", () => {
    vi.stubEnv("NEXT_PUBLIC_AI_LAB_ENABLED", "")
    vi.stubEnv("NEXT_PUBLIC_DEV_PREVIEW", "")
    try {
      render(<DesktopAppSidebar />)
      const labels = screen.getAllByRole("link").map((link) => link.textContent)
      expect(labels).not.toContain("AI Lab")
      expect(labels).toEqual(["Templates", "Baskets", "Inventory", "Library", "My Flyers", "Store", "Billing"])
    } finally {
      vi.unstubAllEnvs()
    }
  })
})
