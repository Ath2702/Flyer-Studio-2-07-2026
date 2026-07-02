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

  it("renders a Buy 1 Get 1 pill and hides the MRP strike alongside it", () => {
    render(<ProductCard {...baseProps} offerBadgeType="bogo" regular_price={120} sale_price={90} />)

    const badge = screen.getByTestId("offer-badge")
    expect(badge).toHaveAttribute("data-offer-badge", "bogo")
    expect(badge).toHaveTextContent("BUY 1 GET 1 FREE")
    expect(badge).toHaveClass("flex-row")
    expect(badge).toHaveClass("h-[18px]")
    expect(badge).toHaveClass("whitespace-nowrap")
    // BOGO is standalone — no MRP strike-through shown next to it.
    expect(screen.queryByText("MRP")).not.toBeInTheDocument()
  })

  it("defaults SAVE badges to green while other untouched badge types stay purple", () => {
    const { rerender } = render(<ProductCard {...baseProps} offerBadgeType="save" discountBadgeBg="#15803D" />)

    expect(screen.getByTestId("offer-badge")).toHaveStyle({ background: "#15803D" })

    rerender(<ProductCard {...baseProps} offerBadgeType="percentage" discountBadgeBg="#15803D" />)
    expect(screen.getByTestId("offer-badge")).toHaveStyle({ background: "#4B1D83" })

    rerender(<ProductCard {...baseProps} offerBadgeType="bogo" discountBadgeBg="#15803D" />)
    expect(screen.getByTestId("offer-badge")).toHaveStyle({ background: "#4B1D83" })
  })

  it("keeps untouched flyers on the stacked default price position", () => {
    render(<ProductCard {...baseProps} />)

    const priceBlock = screen.getByTestId("price-block")

    expect(priceBlock).toHaveStyle({ left: "4px", top: "4px" })
    expect(priceBlock).toHaveTextContent("MRP")
    expect(priceBlock).toHaveTextContent("113")
  })

  it("moves the linked price and MRP block without moving the offer badge", () => {
    const { rerender } = render(<ProductCard {...baseProps} priceBlockPosition={{ x: 0, y: 0 }} />)

    const priceBlock = screen.getByTestId("price-block")
    const offerBadge = screen.getByTestId("offer-badge")

    expect(priceBlock).toHaveStyle({
      left: "0%",
      top: "0%",
      transform: "translate(-0%, -0%)",
    })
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

  it("moves the offer badge when an explicit badge block position is set", () => {
    const { rerender } = render(<ProductCard {...baseProps} offerBadgeBlockPosition={{ x: 0, y: 0 }} />)

    const priceBlock = screen.getByTestId("price-block")
    const offerBadge = screen.getByTestId("offer-badge")

    expect(priceBlock).toHaveStyle({ left: "4px", top: "4px" })
    expect(offerBadge).toHaveStyle({
      left: "0%",
      top: "0%",
      right: "auto",
      transform: "translate(-0%, -0%) scale(1)",
    })

    rerender(<ProductCard {...baseProps} offerBadgeBlockPosition={{ x: 100, y: 35 }} />)

    expect(screen.getByTestId("offer-badge")).toHaveStyle({
      left: "100%",
      top: "35%",
      right: "auto",
      transform: "translate(-100%, -35%) scale(1)",
    })
    expect(screen.getByTestId("price-block")).toHaveStyle({ left: "4px", top: "4px" })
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

  it("renders the modern chevron price container with MRP attached beside sale price", () => {
    render(
      <ProductCard
        {...baseProps}
        sale_price={250}
        regular_price={350}
        unit={null}
        badgeColor="#ED1648"
        mrpBadgeColor="#F97316"
        pricingContainerStyle="modern_chevron"
        priceBlockPosition={{ x: 18, y: 22 }}
      />
    )

    expect(screen.getByTestId("price-block")).toHaveStyle({
      left: "18%",
      top: "22%",
      transform: "translate(-18%, -22%)",
    })
    expect(screen.getByTestId("price-strip")).toHaveAttribute("data-price-style", "modern_chevron")
    // Chevron is scaled up (1.15x base) and anchored inside the corner (no top/left gap).
    expect(screen.getByTestId("price-strip").style.transform).toContain("scale(1.15")
    expect(screen.getByTestId("price-strip").style.transform).toContain("translate(0px, 0px)")
    expect(screen.getByTestId("modern-chevron-mrp")).toHaveStyle({ background: "#F12A1D" })
    expect(screen.getByTestId("modern-chevron-mrp")).toHaveStyle({ borderRadius: "0px" })
    expect(screen.getByTestId("modern-chevron-mrp")).toHaveTextContent("MRP")
    expect(screen.getByTestId("modern-chevron-mrp")).toHaveTextContent("350")
    expect(screen.getByTestId("modern-chevron-price")).toHaveStyle({ background: "#2563EB" })
    expect(screen.getByTestId("modern-chevron-price")).toHaveTextContent("250")
    expect(screen.getByTestId("offer-badge")).toHaveStyle({
      width: "34px",
      height: "34px",
    })
  })

  it("keeps Modern Chevron flush at the top-left only when no explicit price position is set", () => {
    render(<ProductCard {...baseProps} pricingContainerStyle="modern_chevron" />)

    expect(screen.getByTestId("price-block")).toHaveStyle({ left: "0px", top: "0px" })
    expect(screen.getByTestId("price-strip").style.transform).toContain("translate(0px, 0px)")
  })

  it("keeps Modern Chevron compact in small quick-layout cards so corner badges are not clipped", () => {
    render(
      <ProductCard
        {...baseProps}
        sale_price={45}
        regular_price={60}
        unit={null}
        pricingContainerStyle="modern_chevron"
        sizeVariant="small"
        testId="product-card"
      />
    )

    expect(screen.getByTestId("product-card")).toHaveClass("overflow-visible")
    expect(screen.getByTestId("modern-chevron-mrp")).toHaveStyle({ minWidth: "28px" })
    expect(screen.getByTestId("modern-chevron-price")).toHaveStyle({ minWidth: "48px" })
    expect(screen.getByTestId("offer-badge")).toHaveStyle({
      right: "2px",
      top: "2px",
      width: "30px",
      height: "30px",
    })
  })

  it("gives Modern Chevron enough right-side room for wider prices", () => {
    render(
      <ProductCard
        {...baseProps}
        sale_price={1499}
        regular_price={1999}
        unit={null}
        pricingContainerStyle="modern_chevron"
      />
    )

    const price = screen.getByTestId("modern-chevron-price")
    expect(price).toHaveTextContent("1499")
    expect(Number.parseInt(price.style.paddingRight, 10)).toBeGreaterThanOrEqual(18)
    expect(Number.parseInt(price.style.minWidth, 10)).toBeGreaterThanOrEqual(72)
  })

  it("uses a separate product name background without changing the card surface", () => {
    render(
      <ProductCard
        {...baseProps}
        cardBackground="#F8FAFC"
        productNameBackground="#FEF3C7"
        productNameTextColor="#123456"
        testId="product-card"
      />
    )

    expect(screen.getByTestId("product-card")).toHaveStyle({ background: "#F8FAFC" })
    expect(screen.getByTestId("product-name").parentElement).toHaveStyle({ background: "#FEF3C7" })
    expect(screen.getByTestId("product-name")).toHaveStyle({ color: "#123456" })
    expect(screen.getByTestId("price").parentElement).not.toHaveStyle({ background: "#FEF3C7" })
  })

  it("keeps the name strip transparent when only the card background changes", () => {
    render(<ProductCard {...baseProps} cardBackground="#60A5FA" testId="product-card" />)

    expect(screen.getByTestId("product-card")).toHaveStyle({ background: "#60A5FA" })
    expect(screen.getByTestId("product-name").parentElement).toHaveStyle({ background: "transparent" })
  })

  it("keeps Marathi product names visually as bold as English names", () => {
    render(<ProductCard {...baseProps} language="mr" name="à¤¤à¤¾à¤œà¥‡ à¤Ÿà¤®à¤¾à¤Ÿà¤°" />)

    expect(screen.getByTestId("product-name")).toHaveStyle({ fontWeight: "800" })
    expect(screen.getByTestId("product-name").style.fontFamily).toContain("--font-geist-sans")
  })

  it("does not draw a divider line above the product name strip", () => {
    render(<ProductCard {...baseProps} testId="product-card" />)

    const nameStrip = screen.getByTestId("product-name").parentElement
    expect(nameStrip?.style.borderTop).toBe("")
  })

  it("softens old low-radius cards to the modern retail corner radius", () => {
    render(<ProductCard {...baseProps} cardRadius={4} testId="product-card" />)

    expect(screen.getByTestId("product-card")).toHaveStyle({ borderRadius: "8px" })
  })
})

describe("ProductCard product image position", () => {
  it("pans the image with translate so vertical offset is visibly applied", () => {
    render(<ProductCard {...baseProps} imageOffsetX={0} imageOffsetY={20} imageScale={1} />)

    const img = screen.getByAltText("Tata Tea") as HTMLImageElement
    expect(img.style.objectPosition).toBe("center")
    expect(img.style.transform).toBe("translate(0%, 20%) scale(1)")
  })

  it("moves left/up with negative offsets and clamps within bounds", () => {
    render(<ProductCard {...baseProps} imageOffsetX={-20} imageOffsetY={-999} imageScale={1} />)

    const img = screen.getByAltText("Tata Tea") as HTMLImageElement
    expect(img.style.transform).toBe("translate(-20%, -50%) scale(1)")
  })

  it("keeps price, MRP, save badge and name unaffected by image position", () => {
    render(<ProductCard {...baseProps} imageOffsetX={20} imageOffsetY={20} />)

    expect(screen.getByText("MRP")).toBeInTheDocument()
    expect(screen.getByText("₹123")).toBeInTheDocument()
    expect(screen.getByText("₹113")).toBeInTheDocument()
    expect(screen.getByText("SAVE")).toBeInTheDocument()
    expect(screen.getByTestId("product-name")).toHaveTextContent("Tata Tea")
  })
})
