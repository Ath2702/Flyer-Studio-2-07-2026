"use client"

import { useEffect, useState, type MouseEvent } from "react"
import { ArrowLeft, ChevronDown, Download, Eye, Redo2, Save, Settings, Undo2 } from "lucide-react"
import Image from "next/image"
import Link from "next/link"

import { LanguageSwitcher } from "@/components/editor/LanguageSwitcher"
import { RightPanel } from "@/components/editor/RightPanel"
import { Button, buttonVariants } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { APP_BRAND } from "@/lib/brand"
import { captureFlyerCanvas } from "@/lib/canvas-export"
import { useEditorStore } from "@/lib/editor-store"
import { getPaperDimensions } from "@/lib/flyer"
import { exportFilename, useLang } from "@/lib/i18n"
import { cn } from "@/lib/utils"

interface TopEditorBarProps {
  title: string
  onTitleChange: (title: string) => void
}

function downloadDataUrl(dataUrl: string, filename: string) {
  const anchor = document.createElement("a")
  anchor.href = dataUrl
  anchor.download = filename
  anchor.click()
}

export function TopEditorBar({ title, onTitleChange }: TopEditorBarProps) {
  const [previewing, setPreviewing] = useState(false)
  const [leaveGuardOpen, setLeaveGuardOpen] = useState(false)
  const undo = useEditorStore((state) => state.undo)
  const redo = useEditorStore((state) => state.redo)
  const save = useEditorStore((state) => state.save)
  const undoCount = useEditorStore((state) => state.undoStack.length)
  const redoCount = useEditorStore((state) => state.redoStack.length)
  const isDirty = useEditorStore((state) => state.isDirty)
  const paperSize = useEditorStore((state) => state.paperSize)
  const lang = useLang()

  function navigateToTemplates() {
    window.location.href = "/templates"
  }

  function requestLeave(event?: MouseEvent) {
    event?.preventDefault()
    if (isDirty) {
      setLeaveGuardOpen(true)
      return
    }
    navigateToTemplates()
  }

  function saveAndLeave() {
    save()
    setLeaveGuardOpen(false)
    navigateToTemplates()
  }

  function leaveWithoutSaving() {
    useEditorStore.setState({ isDirty: false })
    setLeaveGuardOpen(false)
    navigateToTemplates()
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const mod = event.ctrlKey || event.metaKey
      if (!mod) return

      if (event.key.toLowerCase() === "s") {
        event.preventDefault()
        save()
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
  }, [redo, save, undo])

  useEffect(() => {
    function onBeforeUnload(event: BeforeUnloadEvent) {
      if (!isDirty) return
      event.preventDefault()
      event.returnValue = ""
    }

    window.addEventListener("beforeunload", onBeforeUnload)
    return () => window.removeEventListener("beforeunload", onBeforeUnload)
  }, [isDirty])

  useEffect(() => {
    if (!isDirty) return

    window.history.pushState({ studioLeaveGuard: true }, "", window.location.href)
    function onPopState() {
      setLeaveGuardOpen(true)
      window.history.pushState({ studioLeaveGuard: true }, "", window.location.href)
    }

    window.addEventListener("popstate", onPopState)
    return () => window.removeEventListener("popstate", onPopState)
  }, [isDirty])

  useEffect(() => {
    document.body.classList.toggle("export-rendering", previewing)
    return () => document.body.classList.remove("export-rendering")
  }, [previewing])

  async function exportImage(format: "png" | "jpg") {
    const dataUrl = await captureFlyerCanvas(format)
    if (dataUrl) downloadDataUrl(dataUrl, exportFilename(title || "alphenta-flyer", lang, format))
  }

  async function exportPdf() {
    const dataUrl = await captureFlyerCanvas("png")
    if (!dataUrl) return

    const dimensions = getPaperDimensions(paperSize)
    const { jsPDF } = await import("jspdf")
    const pdf = new jsPDF({ format: [dimensions.width, dimensions.height], unit: "px", hotfixes: ["px_scaling"] })
    pdf.addImage(dataUrl, "PNG", 0, 0, dimensions.width, dimensions.height)
    pdf.save(exportFilename(title || "alphenta-flyer", lang, "pdf"))
  }

  return (
    <header className="editor-chrome flex min-h-14 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-zinc-200 bg-white px-3 py-2 lg:flex-nowrap">
      <div className="flex min-w-0 items-center gap-2.5">
        <button type="button" className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg hover:bg-muted" aria-label="Back to templates" onClick={requestLeave}>
          <ArrowLeft className="size-4" aria-hidden />
        </button>
        <div className="hidden items-center gap-2 sm:flex">
          <div className="flex h-8 w-24 items-center justify-center overflow-hidden rounded-md bg-zinc-950 px-2 shadow-sm" aria-label={APP_BRAND.name}>
            <Image src={APP_BRAND.logoSrc} alt={APP_BRAND.logoAlt} width={128} height={44} className="h-5 w-20 object-contain" priority />
          </div>
          <span className="hidden text-xs font-bold text-zinc-900 2xl:inline">{APP_BRAND.shortName}</span>
        </div>
        <input className="min-w-0 bg-transparent text-sm font-semibold text-zinc-900 outline-none sm:w-44 lg:w-48 xl:w-52" value={title} onChange={(event) => onTitleChange(event.target.value)} aria-label="Flyer title" />
        <span className={isDirty ? "rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800" : "rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-700"}>
          {isDirty ? "Editing" : "Saved"}
        </span>
        <LanguageSwitcher className="shrink-0 [&_button]:px-2 [&_button]:text-xs" />
      </div>
      <div className="flex flex-wrap items-center justify-end gap-1.5 lg:flex-nowrap">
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
        <Button type="button" size="icon-sm" variant="outline" disabled={undoCount === 0} onClick={undo} title="Undo">
          <Undo2 />
        </Button>
        <Button type="button" size="icon-sm" variant="outline" disabled={redoCount === 0} onClick={redo} title="Redo">
          <Redo2 />
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={save}>
          <Save /> Save
        </Button>
        <Button type="button" size="sm" variant={previewing ? "secondary" : "outline"} onClick={() => setPreviewing((current) => !current)}>
          <Eye /> Preview
        </Button>
        <details className="relative">
          <summary className="list-none">
            <Button type="button" size="sm" className="bg-green-600 hover:bg-green-700">
              <Download /> WhatsApp <ChevronDown className="size-4" />
            </Button>
          </summary>
          <div className="absolute right-0 z-40 mt-2 grid min-w-32 gap-1 rounded-lg border bg-popover p-1 text-sm shadow-md">
            <button type="button" data-testid="top-export-whatsapp-png" className="rounded-md px-3 py-2 text-left hover:bg-accent" onClick={() => exportImage("png")}>PNG</button>
            <button type="button" data-testid="top-export-whatsapp-jpg" className="rounded-md px-3 py-2 text-left hover:bg-accent" onClick={() => exportImage("jpg")}>JPG</button>
          </div>
        </details>
        <details className="relative">
          <summary className="list-none">
            <Button type="button" size="sm" className="bg-black hover:bg-black/85">
              <Download /> Print <ChevronDown className="size-4" />
            </Button>
          </summary>
          <div className="absolute right-0 z-40 mt-2 grid min-w-32 gap-1 rounded-lg border bg-popover p-1 text-sm shadow-md">
            <button type="button" data-testid="top-export-print-pdf" className="rounded-md px-3 py-2 text-left hover:bg-accent" onClick={exportPdf}>PDF</button>
            <button type="button" data-testid="top-export-print-png" className="rounded-md px-3 py-2 text-left hover:bg-accent" onClick={() => exportImage("png")}>PNG</button>
          </div>
        </details>
        <Link href="/billing" className={cn(buttonVariants({ size: "sm" }), "bg-[#ED1648] text-white hover:bg-[#c70f39]")}>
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
            <Button type="button" onClick={saveAndLeave}>
              <Save /> Save flyer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </header>
  )
}
