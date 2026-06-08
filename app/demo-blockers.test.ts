import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

function source(...segments: string[]) {
  return readFileSync(join(process.cwd(), ...segments), "utf8")
}

describe("demo blocker source guardrails", () => {
  it("defaults the app shell route to templates", () => {
    const path = join(process.cwd(), "app", "(app)", "page.tsx")

    expect(existsSync(path)).toBe(true)
    expect(readFileSync(path, "utf8")).toContain('redirect("/templates")')
  })

  it("keeps the edit product dialog as a wide portaled modal layout", () => {
    const text = source("components", "product-editor", "EditProductDialog.tsx")

    expect(text).toContain("DialogContent")
    expect(text).toContain("max-w-4xl")
    expect(text).toContain("w-[95vw]")
    expect(text).toContain("max-h-[90vh]")
  })

  it("uses non-overlapping card radios for offer badge settings", () => {
    const text = source("components", "product-editor", "OfferBadgeSettings.tsx")

    expect(text).toContain("RadioGroup")
    expect(text).toContain("grid-cols-3 gap-3")
    expect(text).toContain("SAVE")
  })

  it("uses a package icon placeholder instead of product-name text in image areas", () => {
    const text = source("components", "flyer-templates", "_shared", "ProductCard.tsx")

    expect(text).toContain("Package")
    expect(text).toContain("ProductImage")
    expect(text).not.toContain("text-center text-sm font-semibold capitalize text-slate-500")
  })

  it("keeps studio canvas and side panels in separate responsive lanes", () => {
    const text = source("components", "studio", "StudioLayout.tsx")

    expect(text).toContain("lg:grid-cols-[72px_minmax(0,1fr)_360px]")
    expect(text).toContain("overflow-hidden")
    expect(text).toContain("Settings")
    expect(text).toContain("SheetContent")
  })
})
