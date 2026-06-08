import { fireEvent, render, screen } from "@testing-library/react"
import { createElement } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { TemplateCard } from "@/components/templates-browser/TemplateCard"
import { sampleTemplates } from "@/lib/sample-templates"

describe("TemplateCard", () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("swaps a missing local hero image to its Pollinations fallback", () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {})
    const template = {
      ...sampleTemplates[0],
      slug: "local-only",
      name: "Local Only",
      hero_image_url: "/templates/hero/local-only.png",
      preview_image_url: "/templates/hero/local-only.png",
      hero_source: {
        kind: "local",
        slug: "local-only",
        fallback: {
          kind: "pollinations",
          prompt: "local only fallback hero",
          seed: 12345,
        },
      },
    }

    render(createElement(TemplateCard, { template }))

    const image = screen.getByRole("img", { name: "Local Only" }) as HTMLImageElement
    expect(image.getAttribute("src")).toBe("/templates/hero/local-only.png")

    fireEvent.error(image)

    expect(consoleError).toHaveBeenCalledWith(expect.stringContaining("local-only"))
    expect(image.getAttribute("src")).toContain("https://image.pollinations.ai/prompt/")
    expect(image.getAttribute("src")).toContain("seed=12345")
  })
})
