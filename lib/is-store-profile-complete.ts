import type { StoreProfile } from "@/lib/store-profile"

type StoreProfileLike = Partial<StoreProfile> & {
  store_name?: string | null
  phone_number?: string | null
}

export type MissingStoreProfileField = {
  id: "store-name" | "logo" | "address" | "contact"
  label: string
}

const PLACEHOLDER_STORE_NAMES = new Set(["my store"])

export function cleanStoreProfileText(value?: string | null) {
  return value?.trim() ?? ""
}

export function isPlaceholderStoreName(value?: string | null) {
  const normalized = cleanStoreProfileText(value).toLowerCase().replace(/\s+/g, " ")
  return PLACEHOLDER_STORE_NAMES.has(normalized)
}

export function hasStoreContact(value?: string | null) {
  const normalized = cleanStoreProfileText(value).replace(/\s+/g, "")
  if (!normalized) return false
  return !/^\+?91$/.test(normalized)
}

export function getMissingStoreProfileFields(profile?: StoreProfileLike | null): MissingStoreProfileField[] {
  const storeName = cleanStoreProfileText(profile?.store_name) || cleanStoreProfileText(profile?.name)
  const missing: MissingStoreProfileField[] = []

  if (!storeName || isPlaceholderStoreName(storeName)) {
    missing.push({ id: "store-name", label: "Store name" })
  }

  if (!cleanStoreProfileText(profile?.logo_url)) {
    missing.push({ id: "logo", label: "Logo" })
  }

  if (!cleanStoreProfileText(profile?.address)) {
    missing.push({ id: "address", label: "Address" })
  }

  if (!hasStoreContact(profile?.whatsapp_number) && !hasStoreContact(profile?.phone_number) && !hasStoreContact(profile?.phone)) {
    missing.push({ id: "contact", label: "WhatsApp or phone" })
  }

  return missing
}

export function isStoreProfileComplete(profile?: StoreProfileLike | null) {
  return getMissingStoreProfileFields(profile).length === 0
}
