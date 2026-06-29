"use client"

import { useEffect, useState } from "react"
import { Download, Eye, Loader2, Share2 } from "lucide-react"
import { toast } from "sonner"

import { LabeledSlider } from "@/components/editor/controls/LabeledSlider"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { fetchAccountAccess, useAccountAccess } from "@/lib/billing/account-access"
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
  const [upgradeMessage, setUpgradeMessage] = useState<string | null>(null)
  const { state, entitlements } = useLocalEntitlements()
  const { access } = useAccountAccess()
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

  async function resolveServerExportMode() {
    setUpgradeMessage(null)
    const freshAccess = await fetchAccountAccess()
    if (!freshAccess.canExport) {
      const message = freshAccess.message ?? "Please upgrade your plan to export flyers."
      setUpgradeMessage(message)
      toast.error(message)
      return null
    }

    if (freshAccess.status === "trial") return "server-clean" as const

    const creditResponse = await fetch("/api/credits/use", { method: "POST", cache: "no-store" })
    const payload = await creditResponse.json().catch(() => null) as { error?: string; watermark?: boolean } | null
    if (!creditResponse.ok) {
      const message = payload?.error ?? "Upgrade your plan to export more flyers."
      setUpgradeMessage(message)
      toast.error(message)
      return null
    }

    return payload?.watermark ? "server-watermark" as const : "server-clean" as const
  }

  async function runDownload(format: FlyerExportFormat, action: (watermarkMode: "server-clean" | "server-watermark") => Promise<boolean>) {
    if (exporting) return
    setExporting(format)
    try {
      const watermarkMode = await resolveServerExportMode()
      if (!watermarkMode) return
      const success = await action(watermarkMode)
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
    await runDownload("png", (watermarkMode) => exportFlyerAsPng({ filename: exportFilename(filenameTitle, lang, "png"), pixelRatio, watermarkMode, countUsage: false }))
  }

  async function exportJpg() {
    await runDownload("jpg", (watermarkMode) => exportFlyerAsJpg({ filename: exportFilename(filenameTitle, lang, "jpg"), pixelRatio, watermarkMode, countUsage: false }))
  }

  async function exportPdf() {
    await runDownload("pdf", (watermarkMode) => exportFlyerAsPdf({ filename: exportFilename(filenameTitle, lang, "pdf"), paperSize, pixelRatio, watermarkMode, countUsage: false }))
  }

  function preview() {
    setPreviewing((current) => !current)
  }

  async function shareToWhatsApp() {
    if (exporting) return
    setExporting("share")
    try {
      const watermarkMode = await resolveServerExportMode()
      if (!watermarkMode) return
      const result = await shareFlyerToWhatsApp({ filename: exportFilename(filenameTitle, lang, "jpg"), title, pixelRatio: Math.min(pixelRatio, 2), watermarkMode, countUsage: false })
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
      ? "Free includes 1 flyer template and 1 watermarked export per month."
      : limitReached
        ? "You have used your clean exports. You can still export with watermark or upgrade."
        : "Clean export enabled."
  const exportBlocked = access ? !access.canExport : false
  const exportBlockedTitle = exportBlocked ? "Upgrade to export" : undefined

  return (
    <div data-editor-panel="export" data-testid="panel-export" className="grid gap-6 p-5">
      <header>
        <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500">Export</div>
        <h2 className="mt-1 text-xl font-bold tracking-tight text-zinc-900 dark:text-white">Export flyer</h2>
        <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">{planNote}</p>
      </header>
      <div className="grid gap-3 rounded-lg p-4">
        {upgradeMessage ? (
          <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs font-semibold text-amber-950">
            <div>{upgradeMessage}</div>
            <Button type="button" size="sm" className="mt-2 h-8 bg-amber-900 text-white hover:bg-amber-800" onClick={() => { window.location.href = "/billing" }}>
              View plans
            </Button>
          </div>
        ) : null}
        <Button type="button" data-testid="export-whatsapp-png" className="bg-green-600 hover:bg-green-700" onClick={exportPng} disabled={Boolean(exporting) || exportBlocked} title={exportBlockedTitle}>
          {exporting === "png" ? <Loader2 className="animate-spin" /> : <Download />}
          {exporting === "png" ? exportPreparingMessage("png") : "Download PNG"}
        </Button>
        <Button type="button" data-testid="export-whatsapp-jpg" variant="outline" onClick={exportJpg} disabled={Boolean(exporting) || exportBlocked} title={exportBlockedTitle}>
          {exporting === "jpg" ? <Loader2 className="animate-spin" /> : <Download />}
          {exporting === "jpg" ? exportPreparingMessage("jpg") : "Download JPG"}
        </Button>
        <Button type="button" data-testid="export-print-pdf" className="bg-black hover:bg-black/85" onClick={exportPdf} disabled={Boolean(exporting) || exportBlocked} title={exportBlockedTitle}>
          {exporting === "pdf" ? <Loader2 className="animate-spin" /> : <Download />}
          {exporting === "pdf" ? exportPreparingMessage("pdf") : "Download PDF"}
        </Button>
        <Button type="button" data-testid="export-whatsapp-share" variant="outline" onClick={() => void shareToWhatsApp()} disabled={Boolean(exporting) || exportBlocked} title={exportBlockedTitle}>
          {exporting === "share" ? <Loader2 className="animate-spin" /> : <Share2 />}
          {exporting === "share" ? exportPreparingMessage("share") : "Share on WhatsApp"}
        </Button>
      </div>
      <div className="grid gap-5 rounded-xl bg-gradient-to-b from-white to-slate-50/80 p-5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:from-white/[0.02] dark:to-white/[0.02] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] dark:ring-white/[0.05]">
        <LabeledSlider label="Export quality" min={1} max={3} step={1} value={pixelRatio} testId="slider-export-quality" onChange={setPixelRatio} />
        <Button type="button" variant="ghost" className="rounded-lg border border-slate-200/60 bg-white font-medium text-slate-600 transition-all hover:bg-slate-50 hover:text-slate-900 shadow-sm hover:shadow-md dark:border-0 dark:bg-white/[0.02] dark:text-zinc-400 dark:hover:bg-white/[0.05] dark:hover:text-white" onClick={preview}>
          <Eye className="mr-1.5 size-4" /> Preview before export
        </Button>
        <div className="rounded-lg border border-dashed p-3 text-xs text-muted-foreground">
          Current plan: <span className="font-bold uppercase text-foreground">{state.plan === "starter" ? "free" : state.plan}</span>
        </div>
      </div>
    </div>
  )
}
