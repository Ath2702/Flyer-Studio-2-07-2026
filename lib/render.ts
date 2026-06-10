"use client"

import { getPaperDimensions } from "@/lib/flyer"
import type { PaperSize } from "@/lib/types"

export async function captureFlyerPng(node: HTMLElement) {
  await document.fonts.ready
  const { toPng } = await import("html-to-image")

  return toPng(node, {
    cacheBust: true,
    pixelRatio: 3,
    backgroundColor: "#ffffff",
  })
}

export function downloadDataUrl(dataUrl: string, filename: string) {
  const anchor = document.createElement("a")
  anchor.href = dataUrl
  anchor.download = filename
  anchor.click()
}

export async function createFlyerPdf(dataUrl: string, paperSize: PaperSize) {
  const { jsPDF } = await import("jspdf")
  const dimensions = getPaperDimensions(paperSize)
  const pdf = new jsPDF({
    orientation: dimensions.width > dimensions.height ? "landscape" : "portrait",
    unit: "px",
    format: [dimensions.width, dimensions.height],
    hotfixes: ["px_scaling"],
  })
  pdf.addImage(dataUrl, "PNG", 0, 0, dimensions.width, dimensions.height)
  return pdf
}
