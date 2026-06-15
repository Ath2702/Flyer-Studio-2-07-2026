export type HeroFileDimensions = {
  width: number
  height: number
}

export function readHeroFileDimensions(file: File): Promise<HeroFileDimensions> {
  return new Promise((resolve, reject) => {
    if (typeof Image === "undefined" || typeof URL === "undefined") {
      reject(new Error("Image dimension reading is not available in this environment."))
      return
    }

    const objectUrl = URL.createObjectURL(file)
    const image = new Image()

    image.onload = () => {
      const width = image.naturalWidth || image.width
      const height = image.naturalHeight || image.height
      URL.revokeObjectURL(objectUrl)
      if (!width || !height) {
        reject(new Error("Hero image dimensions could not be read."))
        return
      }
      resolve({ width, height })
    }

    image.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error("Hero image dimensions could not be read."))
    }

    image.src = objectUrl
  })
}
