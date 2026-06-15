"use client"

import { aiLabBasketItemToProduct } from "@/lib/ai-lab/assemble-flyer"
import type { AILabSession } from "@/lib/ai-lab/types"
import type { BasketWithItems } from "@/lib/baskets"
import type { FlyerZones, Product, ProductState } from "@/lib/types"

const DB_NAME = "alphenta_ai_lab_studio_handoff_v1"
const STORE_NAME = "payloads"
const DB_VERSION = 1

const FLYER_ZONES_STORAGE_PREFIX = "shelfsnap_flyer_zones_v1:"
const FLYER_PRODUCT_STATES_STORAGE_PREFIX = "shelfsnap_flyer_product_states_v1:"
const FLYER_METADATA_STORAGE_PREFIX = "shelfsnap_flyer_metadata_v1:"
const AI_LAB_PRODUCTS_STORAGE_PREFIX = "ai_lab_products_"

export type AILabStudioPayload = {
  zones: FlyerZones
  productStates: ProductState[]
  products?: Product[]
  basket?: BasketWithItems
  session?: AILabSession
}

function hasIndexedDB() {
  return typeof window !== "undefined" && "indexedDB" in window
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!hasIndexedDB()) {
      reject(new Error("IndexedDB is not available"))
      return
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "flyerId" })
      }
    }
    request.onerror = () => reject(request.error ?? new Error("IndexedDB open failed"))
    request.onsuccess = () => resolve(request.result)
  })
}

function withStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, mode)
        const store = transaction.objectStore(STORE_NAME)
        const request = run(store)
        request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed"))
        request.onsuccess = () => resolve(request.result)
        transaction.oncomplete = () => db.close()
        transaction.onerror = () => {
          db.close()
          reject(transaction.error ?? new Error("IndexedDB transaction failed"))
        }
      })
  )
}

export async function writeAILabStudioHandoff(flyerId: string, payload: AILabStudioPayload): Promise<void> {
  await withStore("readwrite", (store) =>
    store.put({
      flyerId,
      payload,
      created_at: new Date().toISOString(),
    })
  )
}

export async function readAILabStudioHandoff(flyerId: string): Promise<AILabStudioPayload | null> {
  const row = await withStore<{ payload?: AILabStudioPayload } | undefined>("readonly", (store) => store.get(flyerId))
  return row?.payload ?? null
}

export async function createHeroThumbnail(dataUrl: string | null | undefined): Promise<string | null> {
  if (!dataUrl || typeof window === "undefined" || typeof document === "undefined" || !dataUrl.startsWith("data:image/")) {
    return dataUrl ?? null
  }

  return new Promise((resolve) => {
    const image = new Image()
    image.onload = () => {
      try {
        const width = 640
        const height = 360
        const canvas = document.createElement("canvas")
        canvas.width = width
        canvas.height = height
        const context = canvas.getContext("2d")
        if (!context) {
          resolve(null)
          return
        }
        context.fillStyle = "#FFFFFF"
        context.fillRect(0, 0, width, height)
        context.drawImage(image, 0, 0, width, height)
        resolve(canvas.toDataURL("image/jpeg", 0.72))
      } catch {
        resolve(null)
      }
    }
    image.onerror = () => resolve(null)
    image.src = dataUrl
  })
}

function cloneZones(zones: FlyerZones): FlyerZones {
  return JSON.parse(JSON.stringify(zones)) as FlyerZones
}

export function persistAILabLocalDraft(flyerId: string, payload: AILabStudioPayload, heroPreviewUrl?: string | null): boolean {
  if (typeof window === "undefined" || !flyerId.startsWith("ai-")) return false
  const products = payload.products ?? payload.basket?.items.slice(0, 15).map(aiLabBasketItemToProduct) ?? []
  const zones = cloneZones(payload.zones)
  if (heroPreviewUrl) {
    zones.hero.backgroundImage = heroPreviewUrl
  }

  const now = new Date().toISOString()
  try {
    localStorage.setItem(`${FLYER_ZONES_STORAGE_PREFIX}${flyerId}`, JSON.stringify(zones))
    localStorage.setItem(`${FLYER_PRODUCT_STATES_STORAGE_PREFIX}${flyerId}`, JSON.stringify(payload.productStates))
    localStorage.setItem(`${AI_LAB_PRODUCTS_STORAGE_PREFIX}${flyerId}`, JSON.stringify(products))
    localStorage.setItem(`${FLYER_METADATA_STORAGE_PREFIX}${flyerId}`, JSON.stringify({
      id: flyerId,
      title: payload.session?.result.offer_headline ?? zones.hero.headline ?? "AI Lab Flyer",
      status: "unfinished",
      created_at: payload.session?.created_at ?? now,
      updated_at: now,
      template_slug: zones.templateSlug,
      template_name: "AI Lab",
      language: zones.language,
      preview_image_url: heroPreviewUrl ?? zones.hero.backgroundImage,
      thumbnail_url: heroPreviewUrl ?? zones.hero.backgroundImage,
    }))
    window.dispatchEvent(new CustomEvent("shelfsnap:flyer-history-changed", { detail: { flyerId } }))
    return true
  } catch {
    return false
  }
}
