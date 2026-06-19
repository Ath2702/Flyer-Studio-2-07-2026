"use client"

import type { AILabGenerationResult, AILabInputs, AILabRegenerateReason } from "@/lib/ai-lab/types"
import type { BasketWithItems } from "@/lib/baskets"

export const AI_LAB_GENERATED_HEROES_KEY = "alphenta_ai_lab_generated_heroes_v1"
export const MAX_GENERATED_HERO_HISTORY = 12

const DB_NAME = "alphenta_ai_lab_studio_handoff_v1"
const STORE_NAME = "payloads"
const DB_VERSION = 1
const PAYLOAD_FALLBACK_PREFIX = "alphenta_ai_lab_generated_hero_payload_"

export type GeneratedHeroStatus = "generated" | "used"

export interface GeneratedHeroHistoryItem {
  id: string
  prompt: string
  language: string
  image_url: string
  palette_json: AILabGenerationResult["palette"] | null
  regenerate_reason?: AILabRegenerateReason
  status: GeneratedHeroStatus
  used_flyer_id: string | null
  created_at: string
}

export interface GeneratedHeroPayload {
  inputs: AILabInputs
  result: AILabGenerationResult
  fullBasket: BasketWithItems
  generatedHeroPrompt?: string
  regenerateReason?: AILabRegenerateReason
}

function localStorageTarget() {
  if (typeof window === "undefined") return null
  try {
    return window.localStorage
  } catch {
    return null
  }
}

function hasIndexedDB() {
  return typeof window !== "undefined" && "indexedDB" in window
}

function payloadStorageKey(id: string) {
  return `${PAYLOAD_FALLBACK_PREFIX}${id}`
}

function payloadIndexedDbKey(id: string) {
  return `generated-hero:${id}`
}

function parseHistory(value: string | null): GeneratedHeroHistoryItem[] {
  if (!value) return []
  try {
    const parsed = JSON.parse(value) as GeneratedHeroHistoryItem[]
    if (!Array.isArray(parsed)) return []
    return parsed.filter((item) =>
      item &&
      typeof item.id === "string" &&
      typeof item.prompt === "string" &&
      typeof item.language === "string" &&
      typeof item.image_url === "string" &&
      (item.status === "generated" || item.status === "used") &&
      typeof item.created_at === "string"
    )
  } catch {
    return []
  }
}

function writeHistory(items: GeneratedHeroHistoryItem[]) {
  const next = items.slice(0, MAX_GENERATED_HERO_HISTORY)
  const target = localStorageTarget()
  if (!target) return next
  try {
    target.setItem(AI_LAB_GENERATED_HEROES_KEY, JSON.stringify(next))
  } catch {
    // Keep the in-memory result usable even when persistent storage is full or blocked.
  }
  return next
}

export function readGeneratedHeroHistory(): GeneratedHeroHistoryItem[] {
  const target = localStorageTarget()
  if (!target) return []
  try {
    return parseHistory(target.getItem(AI_LAB_GENERATED_HEROES_KEY)).slice(0, MAX_GENERATED_HERO_HISTORY)
  } catch {
    return []
  }
}

export function upsertGeneratedHeroHistoryItem(item: GeneratedHeroHistoryItem): GeneratedHeroHistoryItem[] {
  const existing = readGeneratedHeroHistory()
  const withoutDuplicates = existing.filter((current) => current.id !== item.id && current.image_url !== item.image_url)
  return writeHistory([item, ...withoutDuplicates])
}

export function markGeneratedHeroUsed(id: string, flyerId: string): GeneratedHeroHistoryItem[] {
  return writeHistory(
    readGeneratedHeroHistory().map((item) =>
      item.id === id
        ? {
            ...item,
            status: "used",
            used_flyer_id: flyerId,
          }
        : item
    )
  )
}

export function removeGeneratedHeroHistoryItem(id: string): GeneratedHeroHistoryItem[] {
  try {
    localStorageTarget()?.removeItem(payloadStorageKey(id))
  } catch {
    // Ignore blocked storage while still removing the visible card from memory.
  }
  return writeHistory(readGeneratedHeroHistory().filter((item) => item.id !== id))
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

function writePayloadFallback(id: string, payload: GeneratedHeroPayload) {
  const target = localStorageTarget()
  if (!target) return false
  try {
    target.setItem(payloadStorageKey(id), JSON.stringify(payload))
    return true
  } catch {
    return false
  }
}

export async function writeGeneratedHeroPayload(id: string, payload: GeneratedHeroPayload): Promise<boolean> {
  try {
    await withStore("readwrite", (store) =>
      store.put({
        flyerId: payloadIndexedDbKey(id),
        payload,
        created_at: new Date().toISOString(),
      })
    )
    return true
  } catch {
    return writePayloadFallback(id, payload)
  }
}

export async function readGeneratedHeroPayload(id: string): Promise<GeneratedHeroPayload | null> {
  try {
    const row = await withStore<{ payload?: GeneratedHeroPayload } | undefined>("readonly", (store) => store.get(payloadIndexedDbKey(id)))
    if (row?.payload) return row.payload
  } catch {
    // Fall through to the localStorage fallback used in tests and unsupported browsers.
  }

  const target = localStorageTarget()
  if (!target) return null
  try {
    const raw = target.getItem(payloadStorageKey(id))
    return raw ? (JSON.parse(raw) as GeneratedHeroPayload) : null
  } catch {
    return null
  }
}

export async function deleteGeneratedHeroPayload(id: string): Promise<void> {
  try {
    localStorageTarget()?.removeItem(payloadStorageKey(id))
  } catch {
    // Continue with IndexedDB cleanup below.
  }
  try {
    await withStore("readwrite", (store) => store.delete(payloadIndexedDbKey(id)))
  } catch {
    // Unsupported storage should not block removing the visible history card.
  }
}
