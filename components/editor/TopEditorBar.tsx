"use client"

import { useEffect, useState } from "react"
import { ArrowLeft, ChevronDown, Download, Eye, Redo2, Save, Settings, Undo2 } from "lucide-react"
import { jsPDF } from "jspdf"
import Image from "next/image"
import Link from "next/link"

import { LanguageSwitcher } from "@/components/editor/LanguageSwitcher"
import { RightPanel } from "@/components/editor/RightPanel"
import { Button, buttonVariants } from "@/components/ui/button"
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
  const undo = useEditorStore((state) => state.undo)
  const redo = useEditorStore((state) => state.redo)
  const save = useEditorStore((state) => state.save)
  const undoCount = useEditorStore((state) => state.undoStack.length)
  const redoCount = useEditorStore((state) => state.redoStack.length)
  const isDirty = useEditorStore((state) => state.isDirty)
  const paperSize = useEditorStore((state) => state.paperSize)
  const lang = useLang()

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
    const pdf = new jsPDF({ format: [dimensions.width, dimensions.height], unit: "px", hotfixes: ["px_scaling"] })
    pdf.addImage(dataUrl, "PNG", 0, 0, dimensions.width, dimensions.height)
    pdf.save(exportFilename(title || "alphenta-flyer", lang, "pdf"))
  }

  return (
    <header className="editor-chrome flex min-h-16 shrink-0 flex-wrap items-center justify-between gap-3 border-b border-zinc-200 bg-white px-4 py-3">
      <div className="flex min-w-0 items-center gap-3">
        <Link href="/templates" className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg hover:bg-muted" aria-label="Back to templates">
          <ArrowLeft className="size-4" aria-hidden />
        </Link>
        <Image src={APP_BRAND.logoSrc} alt={APP_BRAND.logoAlt} width={160} height={54} className="hidden h-9 w-36 object-contain sm:block" />
        <input className="min-w-0 bg-transparent text-sm font-semibold outline-none sm:w-72" value={title} onChange={(event) => onTitleChange(event.target.value)} aria-label="Flyer title" />
        <span className={isDirty ? "rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800" : "rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-700"}>
          {isDirty ? "Editing" : "Saved"}
        </span>
        <LanguageSwitcher className="shrink-0" />
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Sheet>
          <SheetTrigger
            render={
              <Button variant="outline" className="lg:hidden">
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
        <Button type="button" variant="outline" onClick={save}>
          <Save /> Save
        </Button>
        <Button type="button" variant={previewing ? "secondary" : "outline"} onClick={() => setPreviewing((current) => !current)}>
          <Eye /> Preview
        </Button>
        <details className="relative">
          <summary className="list-none">
            <Button type="button" className="bg-green-600 hover:bg-green-700">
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
            <Button type="button" className="bg-black hover:bg-black/85">
              <Download /> Print <ChevronDown className="size-4" />
            </Button>
          </summary>
          <div className="absolute right-0 z-40 mt-2 grid min-w-32 gap-1 rounded-lg border bg-popover p-1 text-sm shadow-md">
            <button type="button" data-testid="top-export-print-pdf" className="rounded-md px-3 py-2 text-left hover:bg-accent" onClick={exportPdf}>PDF</button>
            <button type="button" data-testid="top-export-print-png" className="rounded-md px-3 py-2 text-left hover:bg-accent" onClick={() => exportImage("png")}>PNG</button>
          </div>
        </details>
        <Link href="/billing" className={cn(buttonVariants(), "bg-gradient-to-r from-pink-600 to-purple-600 text-white hover:opacity-90")}>
          Upgrade
        </Link>
      </div>
    </header>
  )
}
