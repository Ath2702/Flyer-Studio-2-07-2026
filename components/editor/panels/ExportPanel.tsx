"use client"

import { useEffect, useState } from "react"
import { Download, Eye, Loader2, Share2 } from "lucide-react"
import { toast } from "sonner"

import { LabeledSlider } from "@/components/editor/controls/LabeledSlider"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { useLocalEntitlements } from "@/lib/billing/entitlements"
import { exportFlyerAsJpg, exportFlyerAsPdf, exportFlyerAsPng, exportPreparingMessage, shareFlyerToWhatsApp } from "@/lib/canvas-export"
import { useEditorStore } from "@/lib/editor-store"
import { recordFlyerExportMetadata, type FlyerExportFormat } from "@/lib/flyer-db"
import { exportFilename, resolveCopy, useLang } from "@/lib/i18n"
import { getTemplateBySlug } from "@/lib/sample-templates"

export function ExportPanel() {
  const [pixelRatio, setPixelRatio] = useState(3)
  const [previewing, setPreviewing] = useState(false)
  const [exporting, setExporting] = useState<"png" | "jpg" | "pdf" | "share" | null>(null)
  const { state, entitlements } = useLocalEntitlements()
  const flyerId = useEditorStore((state) => state.flyerId)
  const zones = useEditorStore((state) => state.zones)
  const productStates = useEditorStore((state) => state.productStates)
  const paperSize = useEditorStore((state) => state.paperSize)
  const lang = useLang()
  const template = zones?.templateSlug ? getTemplateBySlug(zones.templateSlug) : null
  const title = resolveCopy(template, zones?.copyOverrides, lang, "hero.headline") || zones?.hero.headline || "alphenta-flyer"
  const filenameTitle = zones?.templateSlug || title

  useEffect(() => {
    document.body.classList.toggle("flyer-previewing", previewing)
    if (previewing) {
      window.dispatchEvent(new Event("shelfsnap:canvas-fit-page"))
    }
    return () => document.body.classList.remove("flyer-previewing")
  }, [previewing])

  function currentSnapshot() {
    return zones ? { zones, productStates } : undefined
  }

  async function recordDownloaded(format: FlyerExportFormat) {
    return recordFlyerExportMetadata(flyerId, { action: "downloaded", format, snapshot: currentSnapshot() })
  }

  async function runDownload(format: FlyerExportFormat, action: () => Promise<boolean>) {
    if (exporting) return
    setExporting(format)
    try {
      const success = await action()
      if (!success) return
      const recorded = await recordDownloaded(format)
      if (!recorded) {
        toast.error("Downloaded, but could not update My Flyers status. Please save again.")
        return
      }
      toast.success(`${format.toUpperCase()} downloaded. Saved to My Flyers.`)
    } catch {
      toast.error("Export failed. Please try again.")
    } finally {
      setExporting(null)
    }
  }

  async function exportPng() {
    await runDownload("png", () => exportFlyerAsPng({ filename: exportFilename(filenameTitle, lang, "png"), pixelRatio }))
  }

  async function exportJpg() {
    await runDownload("jpg", () => exportFlyerAsJpg({ filename: exportFilename(filenameTitle, lang, "jpg"), pixelRatio }))
  }

  async function exportPdf() {
    await runDownload("pdf", () => exportFlyerAsPdf({ filename: exportFilename(filenameTitle, lang, "pdf"), paperSize, pixelRatio }))
  }

  function preview() {
    setPreviewing((current) => !current)
  }

  async function shareToWhatsApp() {
    if (exporting) return
    setExporting("share")
    try {
      const result = await shareFlyerToWhatsApp({ filename: exportFilename(filenameTitle, lang, "jpg"), title, pixelRatio: Math.min(pixelRatio, 2) })
      if (!result) return
      const recorded = await recordFlyerExportMetadata(flyerId, {
        action: result === "shared" ? "shared" : "downloaded",
        format: "jpg",
        snapshot: currentSnapshot(),
      })
      if (!recorded) {
        toast.error("Downloaded, but could not update My Flyers status. Please save again.")
        return
      }
      toast.success(result === "shared" ? "Shared. Saved to My Flyers." : "JPG downloaded. Saved to My Flyers.")
    } catch {
      toast.error("Share failed. Please try again.")
    } finally {
      setExporting(null)
    }
  }

  const limitReached = entitlements.plan === "growth" && entitlements.clean_exports_remaining === 0
  const planNote =
    entitlements.plan === "starter"
      ? "Clean export enabled. Starter plan is limited to 5 customized templates."
      : limitReached
        ? "You have used your clean exports. You can still export with watermark or upgrade."
        : "Clean export enabled."

  return (
    <div data-editor-panel="export" data-testid="panel-export" className="grid gap-4 p-4">
      <header>
        <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Export</div>
        <h2 className="mt-1 text-lg font-bold">Export flyer</h2>
        <p className="mt-1 text-xs font-semibold text-muted-foreground">{planNote}</p>
      </header>
      <Card className="gap-3 rounded-lg p-4">
        <Button type="button" data-testid="export-whatsapp-png" className="bg-green-600 hover:bg-green-700" onClick={exportPng} disabled={Boolean(exporting)}>
          {exporting === "png" ? <Loader2 className="animate-spin" /> : <Download />}
          {exporting === "png" ? exportPreparingMessage("png") : "Download PNG"}
        </Button>
        <Button type="button" data-testid="export-whatsapp-jpg" variant="outline" onClick={exportJpg} disabled={Boolean(exporting)}>
          {exporting === "jpg" ? <Loader2 className="animate-spin" /> : <Download />}
          {exporting === "jpg" ? exportPreparingMessage("jpg") : "Download JPG"}
        </Button>
        <Button type="button" data-testid="export-print-pdf" className="bg-black hover:bg-black/85" onClick={exportPdf} disabled={Boolean(exporting)}>
          {exporting === "pdf" ? <Loader2 className="animate-spin" /> : <Download />}
          {exporting === "pdf" ? exportPreparingMessage("pdf") : "Download PDF"}
        </Button>
        <Button type="button" data-testid="export-whatsapp-share" variant="outline" onClick={() => void shareToWhatsApp()} disabled={Boolean(exporting)}>
          {exporting === "share" ? <Loader2 className="animate-spin" /> : <Share2 />}
          {exporting === "share" ? exportPreparingMessage("share") : "Share on WhatsApp"}
        </Button>
      </Card>
      <Card className="gap-4 rounded-lg p-4">
        <LabeledSlider label="Export quality" min={1} max={3} step={1} value={pixelRatio} testId="slider-export-quality" onChange={setPixelRatio} />
        <Button type="button" variant="outline" onClick={preview}>
          <Eye /> Preview before export
        </Button>
        <div className="rounded-lg border border-dashed p-3 text-xs text-muted-foreground">
          Demo plan: <span className="font-bold uppercase text-foreground">{state.plan}</span>. Payment is not connected in this MVP.
        </div>
      </Card>
    </div>
  )
}
