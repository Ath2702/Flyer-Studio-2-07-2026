// Client-only: downsample a hero image to a small canvas and return its flat
// RGBA pixel array for the Auto Palette engine. Returns null on SSR, load
// failure, or a CORS-tainted canvas (caller surfaces a friendly warning).

export const HERO_SAMPLE_SIZE = 64

export async function readHeroPixels(src: string, size = HERO_SAMPLE_SIZE): Promise<number[] | null> {
  if (typeof document === "undefined" || !src) return null

  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = "anonymous"
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas")
        canvas.width = size
        canvas.height = size
        const ctx = canvas.getContext("2d")
        if (!ctx) return resolve(null)
        ctx.drawImage(img, 0, 0, size, size)
        const data = ctx.getImageData(0, 0, size, size).data
        resolve(Array.from(data))
      } catch (error) {
        // Tainted canvas (cross-origin without CORS headers) or other failure.
        reject(error)
      }
    }
    img.onerror = () => resolve(null)
    img.src = src
  })
}
