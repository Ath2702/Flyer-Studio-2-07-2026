import { render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it } from "vitest"

import { TemplatePicker } from "@/components/editor/panels/TemplatePicker"
import { useEditorStore } from "@/lib/editor-store"
import { sampleTemplates } from "@/lib/sample-templates"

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
    expect(decodeURIComponent(image.getAttribute("src") ?? "")).toContain(template.preview_image_url)
  })
})