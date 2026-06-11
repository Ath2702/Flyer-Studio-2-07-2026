"use client"

import React from "react"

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
}

export const LOCAL_IMAGES_KEY = "alphenta_local_images_v1"
export const LOCAL_IMAGES_CHANGED_EVENT = "local-images-changed"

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

export function saveLocalImageFromDataUrl(dataUrl: string, name = "Uploaded image", source: LocalImageSource = "library-upload"): string {
  const image: LocalImage = {
    id: crypto.randomUUID(),
    display_name: name.trim() || "Uploaded image",
    image_url: dataUrl,
    created_at: new Date().toISOString(),
    source,
  }

  saveImages([image, ...getLocalImages()])
  return image.image_url
}

export function saveLocalImage(file: File, source: LocalImageSource = "library-upload"): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const imageUrl = saveLocalImageFromDataUrl(reader.result as string, file.name.replace(/\.[^.]+$/, ""), source)
      resolve(imageUrl)
    }
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

export function deleteLocalImage(id: string): void {
  saveImages(getLocalImages().filter((image) => image.id !== id))
}

export function updateLocalImage(
  id: string,
  patch: Partial<Pick<LocalImage, "display_name" | "source" | "category" | "brand" | "fmcg_category">>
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
