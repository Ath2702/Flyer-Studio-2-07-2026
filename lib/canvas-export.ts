"use client"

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

export async function captureFlyerCanvas(format: "png" | "jpg", pixelRatio = 3) {
  const node = document.getElementById("flyer-canvas")
  if (!node) return null

  document.body.classList.add("export-rendering")
  await document.fonts.ready
  await waitForCanvasImages(node)
  await new Promise((resolve) => setTimeout(resolve, 100))

  try {
    const { toJpeg, toPng } = await import("html-to-image")
    return format === "png" ? await toPng(node, { pixelRatio, cacheBust: true }) : await toJpeg(node, { pixelRatio, cacheBust: true, quality: 0.95 })
  } finally {
    document.body.classList.remove("export-rendering")
  }
}
