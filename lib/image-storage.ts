"use client"

import React from "react"
import { removeImageBackground } from "@/lib/background-removal"

export type LocalImageSource = "inventory-upload" | "editor-upload" | "library-upload" | "pasted"

export const FMCG_CATEGORIES = [
  "Snacks",
  "Beverages",
  "Dairy",
  "Bakery",
  "Grocery & Staples",
  "Personal Care",
  "Household",
  "Frozen Foods",
  "Other",
] as const
export type FmcgCategory = (typeof FMCG_CATEGORIES)[number]

export interface LocalImage {
  id: string
  display_name: string
  image_url: string
  created_at: string
  source: LocalImageSource
  category?: string | null
  brand?: string | null
  fmcg_category?: FmcgCategory | null
  aliases?: string[] | null
  is_popular_fmcg?: boolean
}

export const LOCAL_IMAGES_KEY = "alphenta_local_images_v1"
export const LOCAL_IMAGES_CHANGED_EVENT = "local-images-changed"
const DEFAULT_IMAGE_MAX_DIMENSION = 1200
const DEFAULT_IMAGE_QUALITY = 0.82
const ORIGINAL_FALLBACK_MAX_BYTES = 1_500_000
const RASTER_IMAGE_TYPES = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"])

function dispatchLocalImagesChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(LOCAL_IMAGES_CHANGED_EVENT))
    window.dispatchEvent(new Event("library-changed"))
  }
}

export function getLocalImages(): LocalImage[] {
  if (typeof window === "undefined") return []
  try {
    const parsed = JSON.parse(localStorage.getItem(LOCAL_IMAGES_KEY) ?? "[]") as LocalImage[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function saveImages(images: LocalImage[]) {
  if (typeof window === "undefined") return
  localStorage.setItem(LOCAL_IMAGES_KEY, JSON.stringify(images))
  dispatchLocalImagesChanged()
}

function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

function resolveOriginalFallback(file: Blob, resolve: (value: string | null) => void) {
  if (file.size > ORIGINAL_FALLBACK_MAX_BYTES) {
    resolve(null)
    return
  }
  void readFileAsDataUrl(file).then(resolve)
}

export async function fileToOptimizedDataUrl(
  file: File | Blob,
  options: { maxDimension?: number; quality?: number; removeBg?: boolean; onProgress?: (progress: number) => void } = {}
): Promise<string | null> {
  let fileToProcess = file
  if (options.removeBg) {
    fileToProcess = await removeImageBackground(file, options.onProgress)
  }

  if (
    typeof window === "undefined" ||
    typeof document === "undefined" ||
    (!RASTER_IMAGE_TYPES.has(fileToProcess.type) && !options.removeBg)
  ) {
    if (fileToProcess.size > ORIGINAL_FALLBACK_MAX_BYTES) return null
    return readFileAsDataUrl(fileToProcess)
  }

  const maxDimension = options.maxDimension ?? DEFAULT_IMAGE_MAX_DIMENSION
  const quality = options.quality ?? DEFAULT_IMAGE_QUALITY

  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(fileToProcess)
    const image = new Image()

    image.onload = () => {
      try {
        const sourceWidth = image.naturalWidth || image.width
        const sourceHeight = image.naturalHeight || image.height
        if (!sourceWidth || !sourceHeight) {
          URL.revokeObjectURL(objectUrl)
          resolveOriginalFallback(fileToProcess, resolve)
          return
        }

        const scale = Math.min(1, maxDimension / Math.max(sourceWidth, sourceHeight))
        const width = Math.max(1, Math.round(sourceWidth * scale))
        const height = Math.max(1, Math.round(sourceHeight * scale))
        const canvas = document.createElement("canvas")
        canvas.width = width
        canvas.height = height
        const context = canvas.getContext("2d")
        if (!context) {
          URL.revokeObjectURL(objectUrl)
          resolveOriginalFallback(fileToProcess, resolve)
          return
        }

        if (!options.removeBg && fileToProcess.type !== "image/png") {
          context.fillStyle = "#FFFFFF"
          context.fillRect(0, 0, width, height)
        }
        context.drawImage(image, 0, 0, width, height)
        URL.revokeObjectURL(objectUrl)
        
        const exportFormat = options.removeBg || fileToProcess.type === "image/png" ? "image/png" : "image/jpeg"
        resolve(canvas.toDataURL(exportFormat, quality))
      } catch {
        URL.revokeObjectURL(objectUrl)
        resolveOriginalFallback(fileToProcess, resolve)
      }
    }

    image.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      resolveOriginalFallback(fileToProcess, resolve)
    }

    image.src = objectUrl
  })
}

export function saveLocalImageFromDataUrl(dataUrl: string, name = "Uploaded image", source: LocalImageSource = "library-upload"): string {
  const image: LocalImage = {
    id: crypto.randomUUID(),
    display_name: name.trim() || "Uploaded image",
    image_url: dataUrl,
    created_at: new Date().toISOString(),
    source,
  }

  try {
    saveImages([image, ...getLocalImages()])
  } catch {
    try {
      saveImages([image])
    } catch {
      dispatchLocalImagesChanged()
    }
  }
  return image.image_url
}

export function saveLocalImage(file: File, source: LocalImageSource = "library-upload", removeBackground = false, onProgress?: (progress: number) => void): Promise<string | null> {
  return fileToOptimizedDataUrl(file, { removeBg: removeBackground, onProgress }).then((dataUrl) => {
    if (!dataUrl) return null
    return saveLocalImageFromDataUrl(dataUrl, file.name.replace(/\.[^.]+$/, ""), source)
  })
}

export function deleteLocalImage(id: string): void {
  saveImages(getLocalImages().filter((image) => image.id !== id))
}

export function updateLocalImage(
  id: string,
  patch: Partial<Pick<LocalImage, "display_name" | "source" | "category" | "brand" | "fmcg_category" | "aliases" | "is_popular_fmcg">>
) {
  saveImages(getLocalImages().map((image) => (image.id === id ? { ...image, ...patch } : image)))
}

export function useLocalImages() {
  const [images, setImages] = React.useState<LocalImage[]>(() => getLocalImages())

  React.useEffect(() => {
    const handler = () => setImages(getLocalImages())
    window.addEventListener(LOCAL_IMAGES_CHANGED_EVENT, handler)
    window.addEventListener("library-changed", handler)
    window.addEventListener("storage", handler)
    return () => {
      window.removeEventListener(LOCAL_IMAGES_CHANGED_EVENT, handler)
      window.removeEventListener("library-changed", handler)
      window.removeEventListener("storage", handler)
    }
  }, [])

  return images
}
