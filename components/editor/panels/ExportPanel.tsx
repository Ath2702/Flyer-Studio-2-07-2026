"use client"

import { useEffect, useState } from "react"
import { Download, Eye, Loader2, Share2 } from "lucide-react"
import { toast } from "sonner"

import { LabeledSlider } from "@/components/editor/controls/LabeledSlider"
import { Button } from "@/components/ui/button"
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
    <div data-editor-panel="export" data-testid="panel-export" className="grid gap-6 p-5">
      <header>
        <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500">Export</div>
        <h2 className="mt-1 text-xl font-bold tracking-tight text-zinc-900 dark:text-white">Export flyer</h2>
        <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">{planNote}</p>
      </header>
      <div className="grid gap-4 rounded-xl bg-gradient-to-b from-white to-slate-50/80 p-5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:from-white/[0.02] dark:to-white/[0.02] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] dark:ring-white/[0.05]">
        <Button type="button" data-testid="export-whatsapp-png" className="rounded-lg border border-green-900/50 bg-[#0d1f14] font-medium text-green-400 shadow-[inset_0_1px_0_rgba(74,222,128,0.05)] transition-all hover:bg-[#122e1d] hover:text-green-300" onClick={exportPng} disabled={Boolean(exporting)}>
          {exporting === "png" ? <Loader2 className="mr-1.5 size-4 animate-spin" /> : <Download className="mr-1.5 size-4" />}
          {exporting === "png" ? exportPreparingMessage("png") : "Download PNG"}
        </Button>
        <Button type="button" data-testid="export-whatsapp-jpg" variant="ghost" className="rounded-lg border border-zinc-200/60 bg-white font-medium text-zinc-700 transition-all hover:bg-zinc-100 hover:text-zinc-900 dark:border-0 dark:bg-white/[0.02] dark:text-zinc-300 dark:hover:bg-white/[0.05] dark:hover:text-white" onClick={exportJpg} disabled={Boolean(exporting)}>
          {exporting === "jpg" ? <Loader2 className="mr-1.5 size-4 animate-spin" /> : <Download className="mr-1.5 size-4" />}
          {exporting === "jpg" ? exportPreparingMessage("jpg") : "Download JPG"}
        </Button>
        <Button type="button" data-testid="export-print-pdf" className="rounded-lg border border-zinc-300 bg-zinc-800 font-medium text-zinc-100 shadow-sm transition-all hover:bg-zinc-700 hover:text-white dark:border-white/[0.08] dark:bg-[#18181b] dark:text-zinc-300 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] dark:hover:bg-[#27272a] dark:hover:text-white" onClick={exportPdf} disabled={Boolean(exporting)}>
          {exporting === "pdf" ? <Loader2 className="mr-1.5 size-4 animate-spin" /> : <Download className="mr-1.5 size-4" />}
          {exporting === "pdf" ? exportPreparingMessage("pdf") : "Download PDF"}
        </Button>
        <Button type="button" data-testid="export-whatsapp-share" className="rounded-lg border border-green-900/50 bg-[#0d1f14] font-medium text-green-400 shadow-[inset_0_1px_0_rgba(74,222,128,0.05)] transition-all hover:bg-[#122e1d] hover:text-green-300" onClick={() => void shareToWhatsApp()} disabled={Boolean(exporting)}>
          {exporting === "share" ? <Loader2 className="mr-1.5 size-4 animate-spin" /> : <Share2 className="mr-1.5 size-4" />}
          {exporting === "share" ? exportPreparingMessage("share") : "Share on WhatsApp"}
        </Button>
      </div>
      <div className="grid gap-5 rounded-xl bg-gradient-to-b from-white to-slate-50/80 p-5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:from-white/[0.02] dark:to-white/[0.02] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] dark:ring-white/[0.05]">
        <LabeledSlider label="Export quality" min={1} max={3} step={1} value={pixelRatio} testId="slider-export-quality" onChange={setPixelRatio} />
        <Button type="button" variant="ghost" className="rounded-lg border border-slate-200/60 bg-white font-medium text-slate-600 transition-all hover:bg-slate-50 hover:text-slate-900 shadow-sm hover:shadow-md dark:border-0 dark:bg-white/[0.02] dark:text-zinc-400 dark:hover:bg-white/[0.05] dark:hover:text-white" onClick={preview}>
          <Eye className="mr-1.5 size-4" /> Preview before export
        </Button>
        <div className="rounded-lg border border-dashed border-zinc-300 bg-white p-4 text-[11px] leading-relaxed text-zinc-500 dark:border-white/10 dark:bg-white/[0.01] dark:text-zinc-400">
          Demo plan: <span className="font-bold uppercase text-zinc-900 dark:text-white">{state.plan}</span>. Payment is not connected in this MVP.
        </div>
      </div>
    </div>
  )
}
