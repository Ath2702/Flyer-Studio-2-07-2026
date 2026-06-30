import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { ProductSelectorModal } from "@/components/editor/product/ProductSelectorModal"
import type { Product } from "@/lib/types"

vi.mock("@/components/ui/dialog", () => ({
  Dialog: ({ open, children }: { open: boolean; children: React.ReactNode }) => (open ? <div>{children}</div> : null),
  DialogContent: ({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) => <div {...props}>{children}</div>,
  DialogHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogTitle: ({ children }: { children: React.ReactNode }) => <h2>{children}</h2>,
}))

describe("ProductSelectorModal", () => {
  it("renders image-bank product chips with render-endpoint thumbnails", () => {
    const imageUrl = "https://demo.supabase.co/storage/v1/object/public/image-bank/system/oil.png"
    const products: Product[] = [
      {
        id: "oil-1",
        name: "Sunflower Oil",
        sale_price: 120,
        regular_price: 150,
        image_url: imageUrl,
      },
    ]

    render(
      <ProductSelectorModal
        open
        slotIndex={0}
        products={products}
        activeProductIds={[]}
        onOpenChange={() => undefined}
        onSelect={() => undefined}
      />
    )

    expect(screen.getByAltText("Sunflower Oil")).toHaveAttribute(
      "src",
      "https://demo.supabase.co/storage/v1/render/image/public/image-bank/system/oil.png?width=320&height=320&resize=contain&quality=70&format=webp"
    )
  })
})
