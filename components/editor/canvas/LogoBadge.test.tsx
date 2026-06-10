import { render, screen } from "@testing-library/react"
import { createElement } from "react"
import { describe, expect, it } from "vitest"

import { LogoBadge, resolveLogoUrl } from "@/components/editor/canvas/LogoBadge"

describe("LogoBadge", () => {
  it("renders uploaded logos on a transparent wrapper without card chrome", () => {
    const { container } = render(createElement(LogoBadge, { logo_url: "/uploads/store-logo.png", alt: "Store logo", size: "medium", variant: "hero" }))

    const badge = screen.getByTestId("logo-badge")
    const image = container.querySelector("img")

    expect(badge).toHaveAttribute("data-logo-variant", "hero")
    expect(badge).toHaveClass("bg-transparent")
    expect(badge.className).not.toMatch(/\b(?:bg-white|rounded|p-|px-|py-|m-|mx-|my-|shadow|ring-)/)
    expect(image).toHaveAttribute("alt", "Store logo")
    expect(image).toHaveClass("object-contain")
    expect(image).toHaveClass("max-h-full", "max-w-full")
    expect(image).not.toHaveClass("h-full", "w-full")
    expect(image).not.toHaveClass("object-cover")
  })

  it("shows an editor placeholder but hides empty export placeholders by default", () => {
    const editor = render(createElement(LogoBadge, { show_placeholder: true }))
    expect(editor.getByText("Logo")).toBeInTheDocument()
    editor.unmount()

    const exported = render(createElement(LogoBadge, { export_mode: true }))
    expect(exported.queryByTestId("logo-badge")).toBeNull()
  })

  it("preserves flyer override logo priority before store profile fallback", () => {
    expect(resolveLogoUrl({ overrideLogoUrl: "flyer-logo.png", profileLogoUrl: "store-logo.png" })).toBe("flyer-logo.png")
    expect(resolveLogoUrl({ overrideLogoUrl: null, profileLogoUrl: "store-logo.png" })).toBe("store-logo.png")
    expect(resolveLogoUrl({ overrideLogoUrl: "", profileLogoUrl: "" })).toBeNull()
  })
})
