export async function removeImageBackground(image: File | Blob, onProgress?: (progress: number) => void): Promise<Blob> {
  const { removeBackground } = await import("@imgly/background-removal")
  let maxProgress = 0
  return removeBackground(image, {
    publicPath: "https://static.imgly.com/@imgly/background-removal-data/1.7.0/dist/",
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
