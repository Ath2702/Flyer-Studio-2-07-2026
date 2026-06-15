import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { LeftSidebar } from "@/components/editor/LeftSidebar"
import { useEditorStore } from "@/lib/editor-store"
import { sampleTemplates } from "@/lib/sample-templates"

describe("LeftSidebar", () => {
  it("puts Grid immediately after Products in the editor workflow", () => {
    useEditorStore.getState().init("editor-sidebar-order-test", JSON.parse(JSON.stringify(sampleTemplates[0].defaultZones)))

    render(<LeftSidebar />)

    expect(screen.getAllByRole("button").map((button) => button.textContent)).toEqual([
      "Templates",
      "Products",
      "Grid",
      "Images",
      "Text",
      "Colors",
      "Store",
      "Export",
    ])
  })
})
