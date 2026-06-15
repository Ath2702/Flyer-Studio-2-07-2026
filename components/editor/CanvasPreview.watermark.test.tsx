import { render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { CanvasPreview } from "@/components/editor/CanvasPreview"
import { BILLING_ENTITLEMENT_STORAGE_KEY, normalizeEntitlementState } from "@/lib/billing/entitlements"
import { useEditorStore } from "@/lib/editor-store"
import { sampleTemplates } from "@/lib/sample-templates"

function seedEditor() {
  useEditorStore.getState().init("watermark-test", JSON.parse(JSON.stringify(sampleTemplates[0].defaultZones)))
}

function seedPlan(plan: "starter" | "growth" | "pro") {
  localStorage.setItem(BILLING_ENTITLEMENT_STORAGE_KEY, JSON.stringify(normalizeEntitlementState({ plan })))
}

describe("CanvasPreview watermark entitlements", () => {
  beforeEach(() => {
    localStorage.clear()
    vi.stubGlobal("ResizeObserver", class ResizeObserver {
      observe() {}
      disconnect() {}
    })
    seedEditor()
  })

  it("renders the preview watermark for Starter", () => {
    seedPlan("starter")

    render(<CanvasPreview />)

    const watermark = screen.getByTestId("flyer-watermark")

    expect(watermark).toBeInTheDocument()
    expect(watermark.closest('[data-testid="zone-grid"]')).toBe(screen.getByTestId("zone-grid"))
    expect(watermark.closest('[data-testid="zone-hero"]')).toBeNull()
    expect(screen.getAllByText("CREATED WITH FLYER STUDIO").length).toBeGreaterThanOrEqual(24)
  })

  it("does not render the preview watermark for Growth or Pro", () => {
    seedPlan("growth")
    const growth = render(<CanvasPreview />)

    expect(screen.queryByTestId("flyer-watermark")).toBeNull()

    growth.unmount()
    seedPlan("pro")
    render(<CanvasPreview />)

    expect(screen.queryByTestId("flyer-watermark")).toBeNull()
  })
})
