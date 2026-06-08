import { readFileSync } from "node:fs"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

function source(...segments: string[]) {
  return readFileSync(join(process.cwd(), ...segments), "utf8")
}

describe("EditProductDialog parity guardrails", () => {
  it("keeps the Flyerworks sections and controls visible in the modal source", () => {
    const dialog = source("components", "product-editor", "EditProductDialog.tsx")

    expect(dialog).toContain("Edit Product")
    expect(dialog).toContain("Live Preview")
    expect(dialog).toContain("Updates in real-time")
    expect(dialog).toContain("Image Scale")
    expect(dialog).toContain("Visibility Settings")
    expect(dialog).toContain("Offer Badge Settings")
    expect(dialog).toContain("Pricing Container Settings")
    expect(dialog).toContain("Product Name Settings")
    expect(dialog).toContain("Container Style Override")
    expect(dialog).toContain("Save Changes")
  })

  it("uses the new product state fields that must persist on save", () => {
    const dialog = source("components", "product-editor", "EditProductDialog.tsx")
    const productCard = source("components", "flyer-templates", "_shared", "ProductCard.tsx")

    expect(dialog).toContain("image_scale_pct")
    expect(dialog).toContain("pricing_container")
    expect(dialog).toContain("style_override")
    expect(productCard).toContain("image_scale_pct")
    expect(productCard).toContain("floating-badge")
    expect(productCard).toContain("strikethrough-stack")
  })
})
