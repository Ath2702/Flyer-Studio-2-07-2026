import { render, screen } from "@testing-library/react"
import { createElement } from "react"
import type { CSSProperties } from "react"
import { describe, expect, it, vi } from "vitest"

import { ProductCard } from "@/components/editor/canvas/ProductCard"

vi.mock("@/components/common/SafeProductImage", () => ({
  SafeProductImage: ({ src, alt, className, style }: { src: string | null; alt: string; className?: string; style?: CSSProperties }) => (
    createElement("img", { src: src ?? "", alt, className, style })
  ),
}))

const baseProps = {
  id: "prod-1",
  image_url: "/tea.png",
  name: "Tata Tea",
  sale_price: 113,
  regular_price: 123,
  unit: "250 g",
  language: "en" as const,
  badgeStyle: "standard_retail" as const,
  badgeColor: "#ED1648",
  mrpBadgeColor: "#F97316",
  discountBadgeBg: "#15803D",
  borderColor: "#dddddd",
  cardBackground: "#ffffff",
  cardTransparent: false,
  cardRadius: 4,
  imageScale: 1,
  imageOffsetX: 0,
  imageOffsetY: 0,
  priceBadgeSize: 0,
  mrpBadgeSize: 0,
  pricingContainerStyle: "mrp_sale_save" as const,
  pricingContainerSize: 0,
  offerBadgeType: "save" as const,
  offerBadgeSize: 0,
  productNameFontSize: 0,
  sizeVariant: "medium" as const,
  showPrice: true,
  showMRP: true,
  showDiscount: true,
  showName: true,
  isSelected: false,
  onSelect: vi.fn(),
}

describe("ProductCard pricing display", () => {
  it("shows MRP, sale price, and save amount when MRP is above sale price", () => {
    render(<ProductCard {...baseProps} />)

    expect(screen.getByText("MRP")).toBeInTheDocument()
    expect(screen.getByText("₹123")).toBeInTheDocument()
    expect(screen.getByText("₹113")).toBeInTheDocument()
    expect(screen.getByText("SAVE")).toBeInTheDocument()
    expect(screen.getByText("₹10")).toBeInTheDocument()
  })

  it("keeps enabled MRP visible while hiding invalid save badges", () => {
    const { rerender } = render(<ProductCard {...baseProps} regular_price={undefined} />)

    expect(screen.queryByText("MRP")).not.toBeInTheDocument()
    expect(screen.queryByText("SAVE")).not.toBeInTheDocument()

    rerender(<ProductCard {...baseProps} regular_price={100} />)

    expect(screen.getByText("MRP")).toBeInTheDocument()
    expect(screen.getByText("₹100")).toBeInTheDocument()
    expect(screen.queryByText("SAVE")).not.toBeInTheDocument()
    expect(screen.getByText("₹113")).toBeInTheDocument()
  })
  it("renders percentage, custom fallback, custom text, and none badge types consistently", () => {
    const { rerender } = render(<ProductCard {...baseProps} offerBadgeType="percentage" />)

    expect(screen.getByText("8%")).toBeInTheDocument()
    expect(screen.getByText("OFF")).toBeInTheDocument()

    rerender(<ProductCard {...baseProps} offerBadgeType="custom" customOfferText="" />)
    expect(screen.getByText("OFFER")).toBeInTheDocument()

    rerender(<ProductCard {...baseProps} offerBadgeType="custom" customOfferText="HOT DEAL" />)
    expect(screen.getByText("HOT DEAL")).toBeInTheDocument()

    rerender(<ProductCard {...baseProps} offerBadgeType="none" />)
    expect(screen.queryByText("HOT DEAL")).not.toBeInTheDocument()
    expect(screen.queryByText("SAVE")).not.toBeInTheDocument()
    expect(screen.queryByText("OFF")).not.toBeInTheDocument()
  })

  it("moves the linked price and MRP block without moving the offer badge", () => {
    const { rerender } = render(<ProductCard {...baseProps} priceBlockPosition={{ x: 0, y: 0 }} />)

    const priceBlock = screen.getByTestId("price-block")
    const offerBadge = screen.getByTestId("offer-badge")

    expect(priceBlock).toHaveStyle({ left: "8px" })
    expect(priceBlock).toHaveTextContent("MRP")
    expect(priceBlock).toHaveTextContent("₹113")
    expect(offerBadge).toHaveStyle({ right: "8px", top: "8px" })

    rerender(<ProductCard {...baseProps} priceBlockPosition={{ x: 100, y: 35 }} />)

    expect(screen.getByTestId("price-block")).toHaveStyle({
      left: "100%",
      top: "35%",
      transform: "translate(-100%, -35%)",
    })
    expect(screen.getByTestId("offer-badge")).toHaveStyle({ right: "8px", top: "8px" })
  })

  it("uses the configured MRP badge color", () => {
    render(<ProductCard {...baseProps} mrpBadgeColor="#345678" />)

    expect(screen.getByText("MRP").parentElement).toHaveStyle({ background: "#345678" })
  })

  it("uses configured sale price and offer badge colors", () => {
    render(<ProductCard {...baseProps} badgeColor="#EA580C" discountBadgeBg="#166534" />)

    expect(screen.getByTestId("price").parentElement).toHaveStyle({ background: "#EA580C" })
    expect(screen.getByTestId("offer-badge")).toHaveStyle({ background: "#166534" })
  })
})
