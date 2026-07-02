import { describe, expect, it } from "vitest"

import { resolveEditorHeroUrl } from "@/lib/template-assets"

describe("resolveEditorHeroUrl", () => {
  it("rewrites a Supabase public-object hero URL to a smaller editor render", () => {
    const original =
      "https://proj.supabase.co/storage/v1/object/public/header-images/essential-pick.png"
    const out = resolveEditorHeroUrl(original)
    expect(out).toContain("/storage/v1/render/image/public/header-images/essential-pick.png")
    expect(out).toContain("width=1600")
    expect(out).toContain("format=webp")
    // Must NOT still point at the full-res object path.
    expect(out).not.toContain("/object/public/")
  })

  it("leaves non-Supabase URLs unchanged (Pollinations, local, data)", () => {
    const pollinations = "https://image.pollinations.ai/prompt/x?width=1200&height=600"
    expect(resolveEditorHeroUrl(pollinations)).toBe(pollinations)
    expect(resolveEditorHeroUrl("/templates/hero/weekend-big-deals.png")).toBe("/templates/hero/weekend-big-deals.png")
    expect(resolveEditorHeroUrl("data:image/png;base64,AAAA")).toBe("data:image/png;base64,AAAA")
  })

  it("returns null for empty input", () => {
    expect(resolveEditorHeroUrl(null)).toBeNull()
    expect(resolveEditorHeroUrl(undefined)).toBeNull()
    expect(resolveEditorHeroUrl("")).toBeNull()
  })
})
