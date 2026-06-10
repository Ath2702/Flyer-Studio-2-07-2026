"use client"

import { toast } from "sonner"

import { PLAN_LIMITS, type Plan } from "@/lib/plan"

export async function waitForCanvasImages(node: HTMLElement) {
  const images = Array.from(node.querySelectorAll("img"))
  await Promise.all(
    images.map((image) => {
      if (image.complete) return Promise.resolve()
      return new Promise<void>((resolve) => {
        image.addEventListener("load", () => resolve(), { once: true })
        image.addEventListener("error", () => resolve(), { once: true })
      })
    })
  )
}

interface UseCreditResponse {
  success?: boolean
  watermark?: boolean
  error?: string
}

async function reserveExportCredit(): Promise<{ proceed: boolean; watermark: boolean }> {
  try {
    const response = await fetch("/api/credits/use", { method: "POST" })

    if (response.status === 403) {
      const limit = PLAN_LIMITS.growth.creditsPerMonth
      toast.error(`You've used all ${limit} flyers this month. Upgrade to Pro for unlimited.`)
      return { proceed: false, watermark: false }
    }

    if (!response.ok) {
      // Auth / config errors — let the user export without watermark rather than break the editor.
      return { proceed: true, watermark: false }
    }

    const body = (await response.json()) as UseCreditResponse
    return { proceed: true, watermark: Boolean(body.watermark) }
  } catch {
    return { proceed: true, watermark: false }
  }
}

function addWatermarkOverlay(node: HTMLElement) {
  const watermark = document.createElement("div")
  watermark.textContent = "Made with Flyer Studio"
  watermark.setAttribute("data-export-watermark", "true")
  watermark.style.cssText = [
    "position: absolute",
    "left: 0",
    "right: 0",
    "bottom: 12px",
    "text-align: center",
    "color: rgba(255, 255, 255, 0.7)",
    "font-family: system-ui, sans-serif",
    "font-size: 14px",
    "font-weight: 700",
    "letter-spacing: 0.05em",
    "text-shadow: 0 1px 3px rgba(0, 0, 0, 0.55)",
    "pointer-events: none",
    "z-index: 2147483647",
  ].join("; ")

  const computedPosition = window.getComputedStyle(node).position
  const previousInlinePosition = node.style.position
  if (computedPosition === "static") {
    node.style.position = "relative"
  }
  node.appendChild(watermark)

  return () => {
    if (watermark.parentNode === node) node.removeChild(watermark)
    if (computedPosition === "static") {
      node.style.position = previousInlinePosition
    }
  }
}

export async function captureFlyerCanvas(format: "png" | "jpg", pixelRatio = 3) {
  const node = document.getElementById("flyer-canvas")
  if (!node) return null

  const { proceed, watermark } = await reserveExportCredit()
  if (!proceed) return null

  const removeWatermark = watermark ? addWatermarkOverlay(node) : null

  document.body.classList.add("export-rendering")
  await document.fonts.ready
  await waitForCanvasImages(node)
  await new Promise((resolve) => setTimeout(resolve, 100))

  try {
    const { toJpeg, toPng } = await import("html-to-image")
    return format === "png" ? await toPng(node, { pixelRatio, cacheBust: true }) : await toJpeg(node, { pixelRatio, cacheBust: true, quality: 0.95 })
  } finally {
    document.body.classList.remove("export-rendering")
    removeWatermark?.()
  }
}

export type { Plan }
