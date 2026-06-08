"use client"

import React from "react"

const KEY = "shelfsnap_local_library_v1"

export interface LocalImage {
  id: string
  name: string
  name_mr?: string
  dataUrl: string
  createdAt: number
}

export function getLocalLibrary(): LocalImage[] {
  if (typeof window === "undefined") return []
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]")
  } catch {
    return []
  }
}

export function addLocalImage(file: File): Promise<LocalImage> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const img: LocalImage = {
        id: crypto.randomUUID(),
        name: file.name.replace(/\.[^.]+$/, ""),
        dataUrl: reader.result as string,
        createdAt: Date.now(),
      }
      const all = getLocalLibrary()
      all.unshift(img)
      localStorage.setItem(KEY, JSON.stringify(all))
      window.dispatchEvent(new Event("library-changed"))
      resolve(img)
    }
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

export function removeLocalImage(id: string) {
  const filtered = getLocalLibrary().filter((item) => item.id !== id)
  localStorage.setItem(KEY, JSON.stringify(filtered))
  window.dispatchEvent(new Event("library-changed"))
}

export function updateLocalImage(id: string, patch: Partial<Pick<LocalImage, "name" | "name_mr">>) {
  const next = getLocalLibrary().map((item) => (item.id === id ? { ...item, ...patch } : item))
  localStorage.setItem(KEY, JSON.stringify(next))
  window.dispatchEvent(new Event("library-changed"))
}

export function useLocalLibrary() {
  const [items, setItems] = React.useState<LocalImage[]>(() => getLocalLibrary())

  React.useEffect(() => {
    const handler = () => setItems(getLocalLibrary())
    window.addEventListener("library-changed", handler)
    window.addEventListener("storage", handler)
    return () => {
      window.removeEventListener("library-changed", handler)
      window.removeEventListener("storage", handler)
    }
  }, [])

  return items
}
