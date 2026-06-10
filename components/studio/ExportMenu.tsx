"use client"

import type { RefObject } from "react"
import { ChevronDown, Download, MessageCircle } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { buildWhatsAppShareLink } from "@/lib/whatsapp"
import { captureFlyerPng, createFlyerPdf, downloadDataUrl } from "@/lib/render"
import type { Flyer } from "@/lib/types"

interface ExportMenuProps {
  flyer: Flyer
  canvasRef: RefObject<HTMLDivElement>
}

function findCanvas(canvasRef: RefObject<HTMLDivElement>) {
  return canvasRef.current?.querySelector("#flyer-canvas") as HTMLElement | null
}

export function ExportMenu({ flyer, canvasRef }: ExportMenuProps) {
  async function exportPng(share: boolean) {
    const node = findCanvas(canvasRef)
    if (!node) return
    const png = await captureFlyerPng(node)
    downloadDataUrl(png, `${flyer.title}.png`)
    if (share) {
      window.open(buildWhatsAppShareLink(flyer.title, png), "_blank")
    }
    toast.success(share ? "WhatsApp PNG prepared" : "PNG downloaded")
  }

  async function exportPdf(target: "whatsapp" | "print") {
    const node = findCanvas(canvasRef)
    if (!node) return
    const png = await captureFlyerPng(node)
    const pdf = await createFlyerPdf(png, flyer.paper_size)
    pdf.save(`${flyer.title}.pdf`)
    if (target === "whatsapp") {
      window.open(buildWhatsAppShareLink(flyer.title, `${flyer.title}.pdf`), "_blank")
    }
    toast.success(target === "print" ? "Print PDF downloaded" : "WhatsApp PDF prepared")
  }

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <details className="relative">
        <summary className="list-none">
          <Button type="button" className="bg-green-600 hover:bg-green-700">
            <MessageCircle aria-hidden /> Download for WhatsApp <ChevronDown className="size-4" aria-hidden />
          </Button>
        </summary>
        <div className="absolute right-0 z-30 mt-2 grid min-w-36 gap-1 rounded-[8px] border bg-popover p-1 text-sm shadow-md">
          <button type="button" className="rounded-[6px] px-3 py-2 text-left hover:bg-accent" onClick={() => exportPng(true)}>
            PNG
          </button>
          <button type="button" className="rounded-[6px] px-3 py-2 text-left hover:bg-accent" onClick={() => exportPdf("whatsapp")}>
            PDF
          </button>
        </div>
      </details>
      <details className="relative">
        <summary className="list-none">
          <Button type="button" className="bg-black hover:bg-black/85">
            <Download aria-hidden /> Download for Print <ChevronDown className="size-4" aria-hidden />
          </Button>
        </summary>
        <div className="absolute right-0 z-30 mt-2 grid min-w-36 gap-1 rounded-[8px] border bg-popover p-1 text-sm shadow-md">
          <button type="button" className="rounded-[6px] px-3 py-2 text-left hover:bg-accent" onClick={() => exportPng(false)}>
            PNG
          </button>
          <button type="button" className="rounded-[6px] px-3 py-2 text-left hover:bg-accent" onClick={() => exportPdf("print")}>
            PDF
          </button>
        </div>
      </details>
    </div>
  )
}
