export async function removeImageBackground(image: File | Blob, onProgress?: (progress: number) => void): Promise<Blob> {
  const { removeBackground } = await import("@imgly/background-removal")
  let maxProgress = 0
  return removeBackground(image, {
    publicPath: typeof window !== "undefined" ? `${window.location.origin}/imgly/` : "/imgly/",
    progress: (key, current, total) => {
      if (onProgress && total > 0) {
        const percent = Math.round((current / total) * 100)
        if (percent >= maxProgress && percent <= 100) {
          maxProgress = percent
          onProgress(maxProgress)
        }
      }
    }
  })
}
