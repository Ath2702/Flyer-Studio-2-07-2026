"use client"

import { useState } from "react"
import { Download, Eye, Share2 } from "lucide-react"

import { LabeledSlider } from "@/components/editor/controls/LabeledSlider"
import { Toggle } from "@/components/editor/controls/Toggle"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { captureFlyerCanvas } from "@/lib/canvas-export"
import { useEditorStore } from "@/lib/editor-store"
import { getPaperDimensions } from "@/lib/flyer"
import { exportFilename, resolveCopy, useLang } from "@/lib/i18n"
import { getTemplateBySlug } from "@/lib/sample-templates"
import { buildWhatsAppShareLink } from "@/lib/whatsapp"

function downloadDataUrl(dataUrl: string, filename: string) {
  const anchor = document.createElement("a")
  anchor.href = dataUrl
  anchor.download = filename
  anchor.click()
}

export function ExportPanel() {
  const [pixelRatio, setPixelRatio] = useState(3)
  const [hideChrome, setHideChrome] = useState(true)
  const [hideWatermark, setHideWatermark] = useState(false)
  const zones = useEditorStore((state) => state.zones)
  const paperSize = useEditorStore((state) => state.paperSize)
  const lang = useLang()
  const template = zones?.templateSlug ? getTemplateBySlug(zones.templateSlug) : null
  const title = resolveCopy(template, zones?.copyOverrides, lang, "hero.headline") || zones?.hero.headline || "alphenta-flyer"

  async function exportImage(format: "png" | "jpg") {
    const dataUrl = await captureFlyerCanvas(format, pixelRatio)
    if (dataUrl) downloadDataUrl(dataUrl, exportFilename(title, lang, format))
  }

  async function exportPdf() {
    const dataUrl = await captureFlyerCanvas("png", pixelRatio)
    if (!dataUrl) return

    const dimensions = getPaperDimensions(paperSize)
    const { jsPDF } = await import("jspdf")
    const pdf = new jsPDF({ format: [dimensions.width, dimensions.height], unit: "px", hotfixes: ["px_scaling"] })
    pdf.addImage(dataUrl, "PNG", 0, 0, dimensions.width, dimensions.height)
    pdf.save(exportFilename(title, lang, "pdf"))
  }

  function preview() {
    document.body.classList.toggle("export-rendering")
  }

  function shareToWhatsApp() {
    const shareUrl = buildWhatsAppShareLink(title, window.location.href)
    window.open(shareUrl, "_blank", "noopener,noreferrer")
  }

  return (
    <div data-editor-panel="export" data-testid="panel-export" className="grid gap-4 p-4">
      <header>
        <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Export</div>
        <h2 className="mt-1 text-lg font-bold">Download flyer</h2>
      </header>
      <Card className="gap-3 rounded-lg p-4">
        <Button type="button" data-testid="export-whatsapp-png" className="bg-green-600 hover:bg-green-700" onClick={() => exportImage("png")}>
          <Download /> Download WhatsApp PNG
        </Button>
        <Button type="button" data-testid="export-whatsapp-jpg" variant="outline" onClick={() => exportImage("jpg")}>
          <Download /> Download WhatsApp JPG
        </Button>
        <Button type="button" data-testid="export-whatsapp-share" variant="outline" onClick={shareToWhatsApp}>
          <Share2 /> Share on WhatsApp
        </Button>
        <Button type="button" data-testid="export-print-pdf" className="bg-black hover:bg-black/85" onClick={exportPdf}>
          <Download /> Download Print PDF
        </Button>
      </Card>
      <Card className="gap-4 rounded-lg p-4">
        <LabeledSlider label="Export quality" min={1} max={3} step={1} value={pixelRatio} testId="slider-export-quality" onChange={setPixelRatio} />
        <Toggle label="Hide editor icons during export" checked={hideChrome} onChange={setHideChrome} />
        <Toggle label="Hide watermark" checked={hideWatermark} onChange={setHideWatermark} />
        <Button type="button" variant="outline" onClick={preview}>
          <Eye /> Preview before export
        </Button>
      </Card>
    </div>
  )
}
