import { render, screen } from "@testing-library/react"
import type { ReactNode } from "react"
import { describe, expect, it, vi } from "vitest"

import { ProductCardToolbar } from "@/components/editor/product/ProductCardToolbar"

vi.mock("@/components/ui/tooltip", () => ({
  TooltipProvider: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Tooltip: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  TooltipTrigger: ({ render, children }: { render?: ReactNode; children?: ReactNode }) => <>{render ?? children}</>,
  TooltipContent: ({ side = "top", children }: { side?: string; children: ReactNode }) => (
    <div data-testid="toolbar-tooltip-content" data-side={side}>{children}</div>
  ),
}))

const props = {
  color: "#ffffff",
  transparent: false,
  visible: true,
  onColorChange: vi.fn(),
  onColorReset: vi.fn(),
  onTransparentChange: vi.fn(),
  onEdit: vi.fn(),
  onDelete: vi.fn(),
}

describe("ProductCardToolbar", () => {
  it("keeps hover help below lowered product action icons", () => {
    render(<ProductCardToolbar {...props} />)

    const toolbar = screen.getByTestId("product-card-toolbar")
    expect(toolbar).toHaveClass("bottom-6")
    expect(toolbar).not.toHaveClass("bottom-9")

    const tooltips = screen.getAllByTestId("toolbar-tooltip-content")
    expect(tooltips).toHaveLength(3)
    tooltips.forEach((tooltip) => {
      expect(tooltip).toHaveAttribute("data-side", "bottom")
    })
  })
})