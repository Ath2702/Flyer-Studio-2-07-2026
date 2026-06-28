import fs from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

function source(...segments: string[]) {
  return fs.readFileSync(path.join(process.cwd(), ...segments), "utf8")
}

describe("billing page copy", () => {
  it("keeps live plan copy truthful to implemented entitlements", () => {
    const text = [
      source("app", "(app)", "billing", "page.tsx"),
      source("lib", "billing", "plans.ts"),
    ].join("\n")

    expect(text).toContain("Start with one editable flyer each month.")
    expect(text).toContain("Edit 1 flyer template per month")
    expect(text).toContain("1 watermarked export per month")
    expect(text).toContain("Watermark on preview and export")
    expect(text).toContain("Watermarked WhatsApp sharing")
    expect(text).toContain("Clean PNG/PDF export locked")
    expect(text).toContain("Switch to Free Plan")
    expect(text).toContain("Downgrade to Free")
    expect(text).toContain("NEXT_PUBLIC_SUPPORT_WHATSAPP")

    expect(text).toContain("10 clean exports per month")
    expect(text).toContain("Limited templates and hero images")
    expect(text).toContain("Product image library access")
    expect(text).toContain("Unlimited clean exports")
    expect(text).toContain("Unlimited templates and hero images")
    expect(text).toContain("No watermark")
    expect(text).toContain("PNG/PDF export")
    expect(text).toContain("WhatsApp-ready sharing")
    expect(text).toContain("Best value")
    expect(text).toContain("High demand")

    expect(text).not.toContain("Unlimited watermarked exports")
    expect(text).not.toContain("Demo plan switcher")
    expect(text).not.toContain("Current demo plan")
    expect(text).not.toContain("Visual pricing preview")
    expect(text).not.toContain("Payment not connected")
    expect(text).not.toContain("Shelf tags")
    expect(text).not.toContain("Extra flyers at")
    expect(text).not.toContain("WhatsApp share locked")
    expect(text).not.toContain("Billed")
  })
})
