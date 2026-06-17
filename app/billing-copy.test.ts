import fs from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

function source(...segments: string[]) {
  return fs.readFileSync(path.join(process.cwd(), ...segments), "utf8")
}

describe("billing page copy", () => {
  it("keeps MVP plan copy truthful to implemented entitlements", () => {
    const text = source("app", "(app)", "billing", "page.tsx")

    expect(text).toContain("Free forever - try the editor at no cost.")
    expect(text).toContain("Create and edit drafts")
    expect(text).toContain("Customize up to 5 templates")
    expect(text).toContain("Clean PNG/PDF export unlocked")
    expect(text).toContain("WhatsApp-ready sharing")

    expect(text).toContain("10 clean exports per month")
    expect(text).toContain("Unlimited clean exports")
    expect(text).toContain("No watermark")
    expect(text).toContain("PNG/PDF export")
    expect(text).toContain("WhatsApp-ready sharing")

    expect(text).not.toContain("Shelf tags")
    expect(text).not.toContain("Extra flyers at")
    expect(text).not.toContain("WhatsApp share locked")
    expect(text).not.toContain("1 watermarked export per month")
    expect(text).not.toContain("1 flyer per month")
    expect(text).not.toContain("Billed")
  })
})
