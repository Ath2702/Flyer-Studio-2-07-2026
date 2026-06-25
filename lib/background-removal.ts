import { removeBackground } from "@imgly/background-removal"

export async function removeImageBackground(image: File | Blob, onProgress?: (progress: number) => void): Promise<Blob> {
  let maxProgress = 0
  return removeBackground(image, {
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
