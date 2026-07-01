"use client"

import { useCallback, useEffect, useState, type MouseEvent } from "react"
import { ArrowLeft, ChevronDown, Eye, FileImage, FileText, Loader2, MessageCircle, Printer, Redo2, Save, Settings, Undo2 } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"

import { LanguageSwitcher } from "@/components/editor/LanguageSwitcher"
import { RightPanel } from "@/components/editor/RightPanel"
import { Button, buttonVariants } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { APP_BRAND } from "@/lib/brand"
import { exportFlyerAsJpg, exportFlyerAsPdf, exportFlyerAsPng, exportPreparingMessage, type ExportPreparingKind } from "@/lib/canvas-export"
import { useEditorStore } from "@/lib/editor-store"
import { recordFlyerExportMetadata, type FlyerExportAction, type FlyerExportFormat } from "@/lib/flyer-db"
import { exportFilename, useLang } from "@/lib/i18n"
import { cn } from "@/lib/utils"
import { toast } from "sonner"

interface TopEditorBarProps {
  title: string
  onTitleChange: (title: string) => void
}

type ExportShortcutScope = "whatsapp" | "print"
type ActiveExport = { kind: ExportPreparingKind; scope: ExportShortcutScope }

export function TopEditorBar({ title, onTitleChange }: TopEditorBarProps) {
  const router = useRouter()
  const [previewing, setPreviewing] = useState(false)
  const [leaveGuardOpen, setLeaveGuardOpen] = useState(false)
  const [exporting, setExporting] = useState<ActiveExport | null>(null)
  const undo = useEditorStore((state) => state.undo)
  const redo = useEditorStore((state) => state.redo)
  const save = useEditorStore((state) => state.save)
  const setStoreTitle = useEditorStore((state) => state.setTitle)
  const flyerId = useEditorStore((state) => state.flyerId)
  const zones = useEditorStore((state) => state.zones)
  const productStates = useEditorStore((state) => state.productStates)
  const undoCount = useEditorStore((state) => state.undoStack.length)
  const redoCount = useEditorStore((state) => state.redoStack.length)
  const isDirty = useEditorStore((state) => state.isDirty)
  const saveStatus = useEditorStore((state) => state.saveStatus)
  const paperSize = useEditorStore((state) => state.paperSize)
  const lang = useLang()
  // Only block navigation when work is genuinely at risk. "isDirty" alone is
  // too aggressive because it stays true after a local-only save (localStorage
  // draft holds the work, which restores on reload) and during in-flight saves.
  // Users were seeing "Changes may not be saved" even when the top bar clearly
  // read "SAVED LOCALLY" — that's a false alarm and it eroded trust.
  //
  // Guard fires only when:
  //   - saveStatus === "unsaved" → autosave hasn't fired yet, data lives only
  //     in the in-memory Zustand store.
  //   - saveStatus === "failed"  → neither remote nor local save succeeded.
  //
  // "saved-local" and "saving" and "saved" are all considered safe to leave.
  const needsLeaveGuard = saveStatus === "unsaved" || saveStatus === "failed"

  function navigateToTemplates() {
    router.push("/templates")
  }

  function requestLeave(event?: MouseEvent) {
    event?.preventDefault()
    if (needsLeaveGuard) {
      setLeaveGuardOpen(true)
      return
    }
    navigateToTemplates()
  }

  async function saveAndLeave() {
    const saved = await save({ createVersion: true, reason: "manual" })
    if (!saved) {
      toast.error("Saved locally. Server save failed.")
      return
    }
    setLeaveGuardOpen(false)
    navigateToTemplates()
  }

  function leaveWithoutSaving() {
    useEditorStore.setState({ isDirty: false, saveStatus: "saved" })
    setLeaveGuardOpen(false)
    navigateToTemplates()
  }

  const handleManualSave = useCallback(async () => {
    const saved = await save({ createVersion: true, reason: "manual" })
    if (saved) {
      toast.success("Flyer saved.")
      return
    }
    toast.error("Saved locally. Server save failed.")
  }, [save])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const mod = event.ctrlKey || event.metaKey
      if (!mod) return

      if (event.key.toLowerCase() === "s") {
        event.preventDefault()
        void handleManualSave()
      }
      if (event.key.toLowerCase() === "z" && event.shiftKey) {
        event.preventDefault()
        redo()
      } else if (event.key.toLowerCase() === "z") {
        event.preventDefault()
        undo()
      }
    }

    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [handleManualSave, redo, undo])

  useEffect(() => {
    function onBeforeUnload(event: BeforeUnloadEvent) {
      if (!needsLeaveGuard) return
      event.preventDefault()
      event.returnValue = ""
    }

    window.addEventListener("beforeunload", onBeforeUnload)
    return () => window.removeEventListener("beforeunload", onBeforeUnload)
  }, [needsLeaveGuard])

  useEffect(() => {
    if (!needsLeaveGuard) return

    window.history.pushState({ studioLeaveGuard: true }, "", window.location.href)
    function onPopState() {
      setLeaveGuardOpen(true)
      window.history.pushState({ studioLeaveGuard: true }, "", window.location.href)
    }

    window.addEventListener("popstate", onPopState)
    return () => window.removeEventListener("popstate", onPopState)
  }, [needsLeaveGuard])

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

  async function recordExport(action: FlyerExportAction, format: FlyerExportFormat) {
    const recorded = await recordFlyerExportMetadata(flyerId, { action, format, snapshot: currentSnapshot() })
    if (!recorded) {
      toast.error("Downloaded, but could not update My Flyers status. Please save again.")
      return false
    }
    const label = action === "shared" ? "Shared" : action === "printed" ? "Print export ready" : `${format.toUpperCase()} downloaded`
    toast.success(`${label}. Saved to My Flyers.`)
    return true
  }

  async function exportImage(format: "png" | "jpg", action: FlyerExportAction = "downloaded") {
    if (exporting) return
    setExporting({ kind: format, scope: action === "printed" ? "print" : "whatsapp" })
    try {
      const filename = exportFilename(title || "alphenta-flyer", lang, format)
      const success = format === "png"
        ? await exportFlyerAsPng({ filename })
        : await exportFlyerAsJpg({ filename })
      if (success) await recordExport(action, format)
    } catch {
      toast.error("Export failed. Please try again.")
    } finally {
      setExporting(null)
    }
  }

  async function downloadPdf(scope: ExportShortcutScope = "print", action: FlyerExportAction = "printed") {
    if (exporting) return
    setExporting({ kind: "pdf", scope })
    try {
      const success = await exportFlyerAsPdf({ filename: exportFilename(title || "alphenta-flyer", lang, "pdf"), paperSize })
      if (success) await recordExport(action, "pdf")
    } catch {
      toast.error("Export failed. Please try again.")
    } finally {
      setExporting(null)
    }
  }
  function exportMenuLabel(kind: ExportPreparingKind, scope: ExportShortcutScope, label: string) {
    return exporting?.kind === kind && exporting.scope === scope ? exportPreparingMessage(kind) : label
  }

  return (
    <>
    {previewing ? (
      <button
        type="button"
        className="fixed right-4 top-4 z-50 rounded-lg bg-zinc-950 px-3 py-2 text-sm font-semibold text-white shadow-lg hover:bg-zinc-800"
        onClick={() => setPreviewing(false)}
      >
        Close preview
      </button>
    ) : null}
    <header className="editor-chrome sticky top-0 z-50 flex min-h-[60px] shrink-0 flex-wrap items-center justify-between gap-3 border-b border-zinc-200 bg-white/60 dark:border-white/[0.08] dark:bg-black/60 px-4 py-2 backdrop-blur-2xl backdrop-saturate-150 lg:flex-nowrap">
      <div className="flex min-w-0 items-center gap-3">
        <button type="button" className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-zinc-600 dark:text-zinc-400 transition-all hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-white/[0.04] dark:hover:text-white" aria-label="Back to templates" onClick={requestLeave}>
          <ArrowLeft className="size-4" aria-hidden />
        </button>
        <Link href="/templates" className="hidden items-center gap-2 sm:flex" aria-label={APP_BRAND.name}>
          <svg viewBox="0 0 32 36" className="h-9 w-9 text-zinc-900 dark:text-white" fill="none" aria-hidden>
            <path d="M4 3 L20 3 L28 11 L28 25 L20 33 L4 33 Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
            <path d="M20 3 L28 11 L20 11 Z" fill="#ED1648" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
            <path d="M28 25 L20 33 L20 25 Z" fill="#ED1648" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
          </svg>
          <span className="hidden text-sm font-black tracking-[0.04em] text-zinc-900 dark:text-white md:inline">
            FLYER <span className="text-primary">STUDIYO</span>
          </span>
        </Link>
        <input
          className="min-w-0 rounded-md bg-transparent px-2 py-1 text-[15px] font-medium tracking-tight text-zinc-900 dark:text-zinc-100 outline-none transition-colors hover:bg-zinc-100 dark:hover:bg-white/[0.04] focus:bg-zinc-200/50 dark:focus:bg-white/[0.06] focus:ring-1 focus:ring-zinc-300 dark:focus:ring-white/20 sm:w-44 lg:w-48 xl:w-52"
          value={title}
          onChange={(event) => {
            onTitleChange(event.target.value)
            setStoreTitle(event.target.value)
          }}
          aria-label="Flyer title"
        />
        <div className="flex items-center gap-2 px-2">
          <div className={cn("size-1.5 rounded-full", saveStatus === "saving" ? "bg-amber-500 animate-pulse" : saveStatus === "failed" ? "bg-red-500" : isDirty ? "bg-amber-500" : "bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.4)]")} />
          <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
            {saveStatus === "failed" ? "Save failed" : saveStatus === "saving" ? "Saving..." : saveStatus === "saved-local" ? "Saved locally" : isDirty ? "Unsaved" : "Saved"}
          </span>
        </div>
        <LanguageSwitcher className="shrink-0 [&_button]:px-2 [&_button]:text-xs" />
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2 lg:flex-nowrap">
        <Sheet>
          <SheetTrigger
            render={
              <Button variant="outline" size="sm" className="lg:hidden">
                <Settings /> Settings
              </Button>
            }
            data-testid="open-settings-sheet"
          />
          <SheetContent side="right" className="w-[88vw] max-w-sm gap-0 p-0" data-testid="settings-sheet">
            <SheetHeader className="border-b">
              <SheetTitle>Settings</SheetTitle>
            </SheetHeader>
            <RightPanel className="h-full border-l-0" />
          </SheetContent>
        </Sheet>
        <Button type="button" size="icon-sm" variant="ghost" className="rounded-md bg-transparent text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/[0.04] dark:hover:text-white" disabled={undoCount === 0} onClick={undo} title="Undo">
          <Undo2 className="size-4" />
        </Button>
        <Button type="button" size="icon-sm" variant="ghost" className="rounded-md bg-transparent text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/[0.04] dark:hover:text-white" disabled={redoCount === 0} onClick={redo} title="Redo">
          <Redo2 className="size-4" />
        </Button>
        <Button type="button" size="sm" variant="ghost" className="rounded-md bg-transparent font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/[0.04] dark:hover:text-white" data-testid="save-flyer" onClick={() => void handleManualSave()}>
          <Save className="mr-1.5 size-4" /> Save
        </Button>
        <Button type="button" size="sm" variant={previewing ? "secondary" : "ghost"} className={cn("rounded-md font-medium text-zinc-600 dark:text-zinc-400", !previewing && "bg-transparent hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-white/[0.04] dark:hover:text-white")} onClick={() => setPreviewing((current) => !current)}>
          <Eye className="mr-1.5 size-4" /> Preview
        </Button>
        <details className="relative" data-testid="top-whatsapp-menu">
          <summary
            className={cn(buttonVariants({ size: "sm" }), "list-none rounded-md border border-emerald-200 bg-emerald-50 font-medium text-emerald-600 shadow-[0_2px_10px_-3px_rgba(16,185,129,0.2)] transition-all hover:border-emerald-300 hover:bg-emerald-100 hover:text-emerald-700 dark:border-green-900/50 dark:bg-[#0d1f14] dark:text-green-400 dark:shadow-[inset_0_1px_0_rgba(74,222,128,0.05)] dark:hover:bg-[#122e1d] dark:hover:text-green-300", exporting && "pointer-events-none opacity-50")}
            aria-disabled={Boolean(exporting)}
            onClick={(event) => {
              if (exporting) event.preventDefault()
            }}
          >
            {exporting?.scope === "whatsapp" ? <Loader2 className="animate-spin" /> : <MessageCircle />} WhatsApp <ChevronDown className="size-4" />
          </summary>
          <div className="absolute right-0 z-40 mt-2 grid min-w-44 gap-1 rounded-lg border bg-popover p-1 text-sm shadow-md">
            <button type="button" data-testid="export-png" disabled={Boolean(exporting)} className="flex items-center gap-3 rounded-md px-3 py-2 text-left hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50" onClick={() => exportImage("png")}>
              <FileImage className="size-4 text-blue-500" aria-hidden />
              <span className="grid leading-tight">
                <span className="font-semibold">{exportMenuLabel("png", "whatsapp", "PNG")}</span>
                <span className="text-xs text-muted-foreground">High quality image</span>
              </span>
            </button>
            <button type="button" data-testid="top-export-whatsapp-pdf" disabled={Boolean(exporting)} className="flex items-center gap-3 rounded-md px-3 py-2 text-left hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50" onClick={() => downloadPdf("whatsapp", "downloaded")}>
              <FileText className="size-4 text-red-500" aria-hidden />
              <span className="grid leading-tight">
                <span className="font-semibold">{exportMenuLabel("pdf", "whatsapp", "PDF")}</span>
                <span className="text-xs text-muted-foreground">Document format</span>
              </span>
            </button>
          </div>
        </details>
        <details className="relative" data-testid="top-print-menu">
          <summary
            className={cn(buttonVariants({ size: "sm" }), "list-none rounded-md border border-slate-200/60 bg-white font-medium text-slate-700 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)] transition-all hover:bg-slate-50 hover:text-slate-900 dark:border-white/[0.08] dark:bg-[#18181b] dark:text-zinc-300 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] dark:hover:bg-[#27272a] dark:hover:text-white", exporting && "pointer-events-none opacity-50")}
            aria-disabled={Boolean(exporting)}
            onClick={(event) => {
              if (exporting) event.preventDefault()
            }}
          >
            {exporting?.scope === "print" ? <Loader2 className="animate-spin" /> : <Printer />} Print <ChevronDown className="size-4" />
          </summary>
          <div className="absolute right-0 z-40 mt-2 grid min-w-48 gap-1 rounded-lg border bg-popover p-1 text-sm shadow-md">
            <button type="button" data-testid="top-export-print-png" disabled={Boolean(exporting)} className="flex items-center gap-3 rounded-md px-3 py-2 text-left hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50" onClick={() => exportImage("png", "printed")}>
              <FileImage className="size-4 text-blue-500" aria-hidden />
              <span className="grid leading-tight">
                <span className="font-semibold">{exportMenuLabel("png", "print", "PNG Format")}</span>
                <span className="text-xs text-muted-foreground">High quality image</span>
              </span>
            </button>
            <button type="button" data-testid="export-pdf" disabled={Boolean(exporting)} className="flex items-center gap-3 rounded-md px-3 py-2 text-left hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50" onClick={() => downloadPdf("print", "printed")}>
              <FileText className="size-4 text-red-500" aria-hidden />
              <span className="grid leading-tight">
                <span className="font-semibold">{exportMenuLabel("pdf", "print", "PDF Format")}</span>
                <span className="text-xs text-muted-foreground">Document format</span>
              </span>
            </button>
          </div>
        </details>
        <Link href="/billing" className={cn(buttonVariants({ size: "sm" }), "rounded-md border border-transparent bg-zinc-100 font-bold text-zinc-900 shadow-[0_0_15px_rgba(255,255,255,0.1)] transition-all hover:bg-white hover:shadow-[0_0_20px_rgba(255,255,255,0.2)]")}>
          Upgrade
        </Link>
      </div>
      <Dialog open={leaveGuardOpen} onOpenChange={setLeaveGuardOpen}>
        <DialogContent data-testid="unsaved-leave-guard" className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Do you want to save your flyer before leaving?</DialogTitle>
            <DialogDescription>
              Your flyer has unsaved changes. You can save your work before returning to the template selection screen.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setLeaveGuardOpen(false)}>Cancel</Button>
            <Button type="button" variant="outline" onClick={leaveWithoutSaving}>Don&apos;t save</Button>
            <Button type="button" onClick={() => void saveAndLeave()}>
              <Save /> Save flyer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </header>
    </>
  )
}
