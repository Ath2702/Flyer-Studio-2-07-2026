import { fireEvent, render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { TemplatePicker } from "@/components/editor/panels/TemplatePicker"
import { useEditorStore } from "@/lib/editor-store"
import { sampleTemplates, SUPABASE_TEMPLATES_CACHE_KEY } from "@/lib/sample-templates"

vi.mock("@/lib/supabase-templates", () => ({
  fetchSupabaseTemplates: vi.fn(async () => []),
}))

function resetEditor() {
  const zones = JSON.parse(JSON.stringify(sampleTemplates[0].defaultZones))
  useEditorStore.getState().init("template-picker-preview-test", zones)
}

describe("TemplatePicker", () => {
  beforeEach(() => {
    localStorage.clear()
    resetEditor()
  })

  it("shows compact preview images for editor template cards", () => {
    render(<TemplatePicker />)

    const template = sampleTemplates[0]
    const card = screen.getAllByTestId("template-card")[0]
    const image = screen.getByRole("img", { name: `${template.name} preview` })

    expect(card).toHaveAttribute("data-template-slug", template.slug)
    expect(screen.getAllByTestId("editor-template-preview").length).toBeGreaterThan(0)
    expect(image.getAttribute("src")).toBe(template.preview_image_url)
  })

  it("shows live Supabase templates first by newest update time", () => {
    localStorage.setItem(
      SUPABASE_TEMPLATES_CACHE_KEY,
      JSON.stringify([
        {
          slug: "fresh-client-demo",
          name: "Fresh Client Demo",
          description: "Newest client demo template.",
          is_active: true,
          is_published: true,
          product_slots: 6,
          sort_order: 999,
          updated_at: "2026-06-27T10:00:00.000Z",
          preview_image_url: "https://ktlosjkidtwypppohiuf.supabase.co/storage/v1/object/public/header-images/fresh-client-demo.png",
          hero_image_url: "https://ktlosjkidtwypppohiuf.supabase.co/storage/v1/object/public/header-images/fresh-client-demo.png",
        },
      ])
    )

    render(<TemplatePicker />)

    const firstCard = screen.getAllByTestId("template-card")[0]
    expect(firstCard).toHaveAttribute("data-template-slug", "fresh-client-demo")
    expect(screen.getByRole("img", { name: "Fresh Client Demo preview" })).toHaveAttribute(
      "src",
      "https://ktlosjkidtwypppohiuf.supabase.co/storage/v1/object/public/header-images/fresh-client-demo.png"
    )
  })

  it("reveals templates in batches and shows an end marker when all are visible", () => {
    render(<TemplatePicker />)

    expect(screen.getAllByTestId("template-card")).toHaveLength(8)
    expect(screen.queryByText("End of Templates")).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: /load more templates/i }))

    expect(screen.getAllByTestId("template-card").length).toBeGreaterThan(8)

    while (screen.queryByRole("button", { name: /load more templates/i })) {
      fireEvent.click(screen.getByRole("button", { name: /load more templates/i }))
    }

    expect(screen.getByText("End of Templates")).toBeInTheDocument()
    expect(screen.getByText("You've reached the bottom.")).toBeInTheDocument()
  })

  it("lets Marathi templates be previewed and applies Marathi language only from that picker state", () => {
    render(<TemplatePicker />)

    fireEvent.change(screen.getByLabelText("Template preview language"), { target: { value: "mr" } })

    const firstCard = screen.getAllByTestId("template-card")[0]
    expect(firstCard.getAttribute("data-template-slug")).toMatch(/-mr$/)

    fireEvent.click(screen.getAllByRole("button", { name: "Apply" })[0])

    expect(useEditorStore.getState().zones?.language).toBe("mr")
    expect(useEditorStore.getState().zones?.templateSlug).toMatch(/-mr$/)
  })
})
