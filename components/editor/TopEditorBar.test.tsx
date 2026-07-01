import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { TopEditorBar } from "@/components/editor/TopEditorBar"
import { useEditorStore } from "@/lib/editor-store"
import { sampleTemplates } from "@/lib/sample-templates"

const router = vi.hoisted(() => ({
  push: vi.fn(),
}))

const exportMocks = vi.hoisted(() => ({
  exportFlyerAsJpg: vi.fn(),
  exportFlyerAsPdf: vi.fn(),
  exportFlyerAsPng: vi.fn(),
  shareFlyerToWhatsApp: vi.fn(),
  recordFlyerExportMetadata: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}))

vi.mock("next/navigation", () => ({
  useRouter: () => router,
}))

vi.mock("@/lib/canvas-export", () => ({
  exportFlyerAsJpg: exportMocks.exportFlyerAsJpg,
  exportFlyerAsPdf: exportMocks.exportFlyerAsPdf,
  exportFlyerAsPng: exportMocks.exportFlyerAsPng,
  exportPreparingMessage: (kind: "png" | "jpg" | "pdf" | "share") => kind === "share" ? "Preparing WhatsApp share..." : `Preparing ${kind.toUpperCase()}...`,
  shareFlyerToWhatsApp: exportMocks.shareFlyerToWhatsApp,
}))

vi.mock("@/lib/flyer-db", () => ({
  recordFlyerExportMetadata: exportMocks.recordFlyerExportMetadata,
}))

vi.mock("sonner", () => ({
  toast: {
    success: exportMocks.toastSuccess,
    error: exportMocks.toastError,
  },
}))

const originalSave = useEditorStore.getState().save

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

describe("TopEditorBar", () => {
  beforeEach(() => {
    useEditorStore.setState({ save: originalSave })
    useEditorStore.getState().init("leave-guard-test", JSON.parse(JSON.stringify(sampleTemplates[0].defaultZones)))
    useEditorStore.setState({ isDirty: true, saveStatus: "unsaved" as never })
    router.push.mockReset()
    vi.clearAllMocks()
    exportMocks.recordFlyerExportMetadata.mockResolvedValue(true)
    exportMocks.exportFlyerAsPng.mockResolvedValue(true)
    exportMocks.exportFlyerAsJpg.mockResolvedValue(true)
    exportMocks.exportFlyerAsPdf.mockResolvedValue(true)
    exportMocks.shareFlyerToWhatsApp.mockResolvedValue("shared")
    document.body.className = ""
  })

  it("asks how to handle unsaved changes before leaving templates", () => {
    render(<TopEditorBar title="Weekend Big Deals" onTitleChange={() => undefined} />)

    fireEvent.click(screen.getByLabelText("Back to templates"))

    expect(screen.getByText("Do you want to save your flyer before leaving?")).toBeInTheDocument()
    expect(screen.getByText("Save flyer")).toBeInTheDocument()
    expect(screen.getByText("Don't save")).toBeInTheDocument()
    expect(screen.getByText("Cancel")).toBeInTheDocument()
  }, 15000)

  it("navigates away directly when the last save was local-only (no leave guard)", () => {
    // User feedback (2026-06-30): the browser's "Changes may not be saved"
    // dialog was firing on every navigation even when the top bar clearly
    // showed "SAVED LOCALLY". The localStorage draft restores on reload so
    // there is no data-loss risk — the warning was a false alarm and
    // eroded trust. Guard now fires only for "unsaved" or "failed".
    useEditorStore.setState({ isDirty: true, saveStatus: "saved-local" })

    render(<TopEditorBar title="Weekend Big Deals" onTitleChange={() => undefined} />)

    fireEvent.click(screen.getByLabelText("Back to templates"))

    expect(screen.queryByText("Do you want to save your flyer before leaving?")).not.toBeInTheDocument()
    expect(router.push).toHaveBeenCalledWith("/templates")
  }, 15000)

  it("shows accurate dirty lifecycle labels", () => {
    const { rerender } = render(<TopEditorBar title="Weekend Big Deals" onTitleChange={() => undefined} />)

    expect(screen.getByText("Unsaved")).toBeInTheDocument()

    useEditorStore.setState({ isDirty: true, saveStatus: "saving" })
    rerender(<TopEditorBar title="Weekend Big Deals" onTitleChange={() => undefined} />)
    expect(screen.getByText("Saving...")).toBeInTheDocument()

    useEditorStore.setState({ isDirty: true, saveStatus: "saved-local" })
    rerender(<TopEditorBar title="Weekend Big Deals" onTitleChange={() => undefined} />)
    expect(screen.getByText("Saved locally")).toBeInTheDocument()

    useEditorStore.setState({ isDirty: true, saveStatus: "failed" })
    rerender(<TopEditorBar title="Weekend Big Deals" onTitleChange={() => undefined} />)
    expect(screen.getByText("Save failed")).toBeInTheDocument()

    useEditorStore.setState({ isDirty: false, saveStatus: "saved" })
    rerender(<TopEditorBar title="Weekend Big Deals" onTitleChange={() => undefined} />)
    expect(screen.getByText("Saved")).toBeInTheDocument()
  })

  it("manual Save shows success only after the server save succeeds", async () => {
    const pending = deferred<boolean>()
    const save = vi.fn(() => pending.promise)
    useEditorStore.setState({ save: save as never, isDirty: true, saveStatus: "unsaved" as never })

    render(<TopEditorBar title="Weekend Big Deals" onTitleChange={() => undefined} />)

    fireEvent.click(screen.getByRole("button", { name: /^Save$/ }))

    expect(save).toHaveBeenCalledTimes(1)
    expect(exportMocks.toastSuccess).not.toHaveBeenCalled()

    await act(async () => {
      pending.resolve(true)
      await pending.promise
    })

    expect(exportMocks.toastSuccess).toHaveBeenCalledWith("Flyer saved.")
  })

  it("manual Save reports local fallback without clearing server-dirty state", async () => {
    const save = vi.fn(async () => false)
    useEditorStore.setState({ save: save as never, isDirty: true, saveStatus: "saved-local" })

    render(<TopEditorBar title="Weekend Big Deals" onTitleChange={() => undefined} />)

    fireEvent.click(screen.getByRole("button", { name: /^Save$/ }))

    await waitFor(() => expect(exportMocks.toastError).toHaveBeenCalledWith("Saved locally. Server save failed."))
    expect(useEditorStore.getState().isDirty).toBe(true)
  })

  it("uses a dedicated readable preview mode instead of export-rendering", () => {
    render(<TopEditorBar title="Weekend Big Deals" onTitleChange={() => undefined} />)

    fireEvent.click(screen.getByRole("button", { name: "Preview" }))

    expect(document.body).toHaveClass("flyer-previewing")
    expect(document.body).not.toHaveClass("export-rendering")
    expect(screen.getByRole("button", { name: "Close preview" })).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "Close preview" }))

    expect(document.body).not.toHaveClass("flyer-previewing")
  })

  it("routes top WhatsApp PDF through a download helper and metadata recorder", async () => {
    render(<TopEditorBar title="Weekend Big Deals" onTitleChange={() => undefined} />)

    fireEvent.click(screen.getByTestId("top-export-whatsapp-pdf"))

    await waitFor(() => expect(exportMocks.exportFlyerAsPdf).toHaveBeenCalled())
    expect(exportMocks.shareFlyerToWhatsApp).not.toHaveBeenCalled()
    expect(exportMocks.recordFlyerExportMetadata).toHaveBeenCalledWith("leave-guard-test", expect.objectContaining({
      action: "downloaded",
      format: "pdf",
    }))
  })

  it("opens Flyerworks-style WhatsApp and Print download menus", () => {
    render(<TopEditorBar title="Weekend Big Deals" onTitleChange={() => undefined} />)

    const whatsappMenu = screen.getByTestId("top-whatsapp-menu")
    const printMenu = screen.getByTestId("top-print-menu")

    fireEvent.click(screen.getByText("WhatsApp"))
    expect(whatsappMenu).toHaveAttribute("open")
    expect(within(whatsappMenu).getByText("PNG")).toBeInTheDocument()
    expect(within(whatsappMenu).getByText("PDF")).toBeInTheDocument()
    expect(within(whatsappMenu).getByText("High quality image")).toBeInTheDocument()
    expect(within(whatsappMenu).getByText("Document format")).toBeInTheDocument()
    expect(within(whatsappMenu).queryByText("JPG")).toBeNull()
    expect(within(whatsappMenu).queryByText("Share")).toBeNull()

    fireEvent.click(screen.getByText("Print"))
    expect(printMenu).toHaveAttribute("open")
    expect(within(printMenu).getByText("PNG Format")).toBeInTheDocument()
    expect(within(printMenu).getByText("PDF Format")).toBeInTheDocument()
    expect(within(printMenu).getByText("High quality image")).toBeInTheDocument()
    expect(within(printMenu).getByText("Document format")).toBeInTheDocument()
  })
  it("shows a specific top PNG preparing state and keeps preview mode separate", async () => {
    const pending = deferred<boolean>()
    exportMocks.exportFlyerAsPng.mockReturnValue(pending.promise)

    render(<TopEditorBar title="Weekend Big Deals" onTitleChange={() => undefined} />)

    fireEvent.click(screen.getByTestId("export-png"))

    expect(screen.getByText("Preparing PNG...")).toBeInTheDocument()
    expect(document.body).not.toHaveClass("flyer-previewing")
    expect(exportMocks.exportFlyerAsPng).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByTestId("export-png"))
    expect(exportMocks.exportFlyerAsPng).toHaveBeenCalledTimes(1)

    await act(async () => {
      pending.resolve(true)
      await pending.promise
    })
  })

  it("records top Print PDF as printed metadata after export", async () => {
    render(<TopEditorBar title="Weekend Big Deals" onTitleChange={() => undefined} />)

    fireEvent.click(screen.getByTestId("export-pdf"))

    await waitFor(() => expect(exportMocks.exportFlyerAsPdf).toHaveBeenCalled())
    expect(exportMocks.recordFlyerExportMetadata).toHaveBeenCalledWith("leave-guard-test", expect.objectContaining({
      action: "printed",
      format: "pdf",
    }))
  })
})
