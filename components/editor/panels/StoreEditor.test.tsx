import { render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it } from "vitest"

import { StoreEditor } from "@/components/editor/panels/StoreEditor"
import { useEditorStore } from "@/lib/editor-store"
import { STORE_PROFILE_KEY } from "@/lib/store-profile"
import { sampleTemplates } from "@/lib/sample-templates"

describe("StoreEditor", () => {
  beforeEach(() => {
    localStorage.removeItem(STORE_PROFILE_KEY)
    useEditorStore.getState().init("store-editor-accent-test", JSON.parse(JSON.stringify(sampleTemplates[0].defaultZones)))
  })

  it("uses emerald section anchors for store settings", () => {
    render(<StoreEditor />)

    expect(screen.getByTestId("store-panel-title")).toHaveClass("text-emerald-600")
    expect(screen.getByTestId("store-logo-title")).toHaveClass("text-emerald-600")
    expect(screen.getByTestId("store-logo-placement-title")).toHaveClass("text-emerald-600")
    expect(screen.getByTestId("store-footer-title")).toHaveClass("text-emerald-600")
  })
})
