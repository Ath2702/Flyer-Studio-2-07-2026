import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { ExportPanel } from "@/components/editor/panels/ExportPanel"
import { useEditorStore } from "@/lib/editor-store"
import { sampleTemplates } from "@/lib/sample-templates"

const exportMocks = vi.hoisted(() => ({
  exportFlyerAsPng: vi.fn(),
  exportFlyerAsJpg: vi.fn(),
  exportFlyerAsPdf: vi.fn(),
  shareFlyerToWhatsApp: vi.fn(),
  recordFlyerExportMetadata: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}))

vi.mock("@/lib/canvas-export", () => ({
  exportFlyerAsPng: exportMocks.exportFlyerAsPng,
  exportFlyerAsJpg: exportMocks.exportFlyerAsJpg,
  exportFlyerAsPdf: exportMocks.exportFlyerAsPdf,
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

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

describe("ExportPanel history integration", () => {
  beforeEach(() => {
    localStorage.clear()
    vi.clearAllMocks()
    vi.unstubAllGlobals()
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input)
        if (url.includes("/api/account/status")) {
          return new Response(JSON.stringify({
            status: "active",
            canUseEditor: true,
            canExport: true,
            canDownload: true,
            canPreview: true,
            trialCreditsRemaining: 0,
            trialDaysRemaining: 0,
            lockoutCountdownDays: 0,
          }), { status: 200 })
        }
        if (url.includes("/api/credits/use")) {
          return new Response(JSON.stringify({ success: true, watermark: false }), { status: 200 })
        }
        return new Response(JSON.stringify({ error: "Unexpected test URL" }), { status: 404 })
      })
    )
    document.body.className = ""
    useEditorStore.getState().init("export-panel-flyer", JSON.parse(JSON.stringify(sampleTemplates[0].defaultZones)))
    exportMocks.recordFlyerExportMetadata.mockResolvedValue(true)
  })

  it("disables duplicate PNG export clicks, shows progress, records metadata, and toasts success", async () => {
    const pending = deferred<boolean>()
    exportMocks.exportFlyerAsPng.mockReturnValue(pending.promise)

    render(<ExportPanel />)

    fireEvent.click(screen.getByTestId("export-whatsapp-png"))

    expect(screen.getByTestId("export-whatsapp-png")).toBeDisabled()
    expect(screen.getByText("Preparing PNG...")).toBeInTheDocument()
    expect(document.body).not.toHaveClass("flyer-previewing")

    fireEvent.click(screen.getByTestId("export-whatsapp-png"))
    await waitFor(() => expect(exportMocks.exportFlyerAsPng).toHaveBeenCalledTimes(1))

    await act(async () => {
      pending.resolve(true)
      await pending.promise
    })

    await waitFor(() =>
      expect(exportMocks.recordFlyerExportMetadata).toHaveBeenCalledWith("export-panel-flyer", {
        action: "downloaded",
        format: "png",
        snapshot: expect.objectContaining({
          zones: expect.any(Object),
          productStates: expect.any(Array),
        }),
      })
    )
    expect(exportMocks.toastSuccess).toHaveBeenCalledWith("PNG downloaded. Saved to My Flyers.")
  })

  it("warns when the file downloads but My Flyers DB metadata could not be updated", async () => {
    exportMocks.exportFlyerAsPng.mockResolvedValue(true)
    exportMocks.recordFlyerExportMetadata.mockResolvedValue(false)

    render(<ExportPanel />)

    fireEvent.click(screen.getByTestId("export-whatsapp-png"))

    await waitFor(() =>
      expect(exportMocks.toastError).toHaveBeenCalledWith("Downloaded, but could not update My Flyers status. Please save again.")
    )
    expect(exportMocks.toastSuccess).not.toHaveBeenCalledWith("PNG downloaded. Saved to My Flyers.")
  })

  it("records JPG and PDF downloads as downloaded flyer metadata", async () => {
    exportMocks.exportFlyerAsJpg.mockResolvedValue(true)
    exportMocks.exportFlyerAsPdf.mockResolvedValue(true)

    render(<ExportPanel />)

    fireEvent.click(screen.getByTestId("export-whatsapp-jpg"))
    await waitFor(() =>
      expect(exportMocks.recordFlyerExportMetadata).toHaveBeenCalledWith("export-panel-flyer", expect.objectContaining({
        action: "downloaded",
        format: "jpg",
      }))
    )

    fireEvent.click(screen.getByTestId("export-print-pdf"))
    await waitFor(() =>
      expect(exportMocks.recordFlyerExportMetadata).toHaveBeenCalledWith("export-panel-flyer", expect.objectContaining({
        action: "downloaded",
        format: "pdf",
      }))
    )
  })

  it("shows specific JPG and PDF preparing states without entering preview mode", async () => {
    const pendingJpg = deferred<boolean>()
    const pendingPdf = deferred<boolean>()
    exportMocks.exportFlyerAsJpg.mockReturnValue(pendingJpg.promise)
    exportMocks.exportFlyerAsPdf.mockReturnValue(pendingPdf.promise)

    render(<ExportPanel />)

    fireEvent.click(screen.getByTestId("export-whatsapp-jpg"))
    expect(screen.getByText("Preparing JPG...")).toBeInTheDocument()
    expect(document.body).not.toHaveClass("flyer-previewing")

    await act(async () => {
      pendingJpg.resolve(true)
      await pendingJpg.promise
    })

    await waitFor(() => expect(screen.getByTestId("export-whatsapp-jpg")).not.toBeDisabled())

    fireEvent.click(screen.getByTestId("export-print-pdf"))
    expect(screen.getByText("Preparing PDF...")).toBeInTheDocument()
    expect(document.body).not.toHaveClass("flyer-previewing")

    await act(async () => {
      pendingPdf.resolve(true)
      await pendingPdf.promise
    })
  })

  it("shows a specific WhatsApp share preparing state", async () => {
    const pending = deferred<"shared" | "downloaded" | null>()
    exportMocks.shareFlyerToWhatsApp.mockReturnValue(pending.promise)

    render(<ExportPanel />)

    fireEvent.click(screen.getByTestId("export-whatsapp-share"))

    expect(screen.getByText("Preparing WhatsApp share...")).toBeInTheDocument()
    expect(document.body).not.toHaveClass("flyer-previewing")

    await act(async () => {
      pending.resolve("shared")
      await pending.promise
    })
  })

  it("records WhatsApp native share as shared and fallback download as downloaded", async () => {
    exportMocks.shareFlyerToWhatsApp.mockResolvedValueOnce("shared").mockResolvedValueOnce("downloaded")

    render(<ExportPanel />)

    fireEvent.click(screen.getByTestId("export-whatsapp-share"))
    await waitFor(() =>
      expect(exportMocks.recordFlyerExportMetadata).toHaveBeenCalledWith("export-panel-flyer", expect.objectContaining({
        action: "shared",
        format: "jpg",
      }))
    )
    expect(exportMocks.toastSuccess).toHaveBeenCalledWith("Shared. Saved to My Flyers.")

    fireEvent.click(screen.getByTestId("export-whatsapp-share"))
    await waitFor(() =>
      expect(exportMocks.recordFlyerExportMetadata).toHaveBeenCalledWith("export-panel-flyer", expect.objectContaining({
        action: "downloaded",
        format: "jpg",
      }))
    )
    expect(exportMocks.toastSuccess).toHaveBeenCalledWith("JPG downloaded. Saved to My Flyers.")
  })
})
