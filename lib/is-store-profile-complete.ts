import type { StoreProfile } from "@/lib/store-profile"

type StoreProfileLike = Partial<StoreProfile> & {
  store_name?: string | null
  phone_number?: string | null
}

function clean(value?: string | null) {
  return value?.trim() ?? ""
}

function hasContact(value?: string | null) {
  const normalized = clean(value).replace(/\s+/g, "")
  if (!normalized) return false
  return !/^\+?91$/.test(normalized)
}

export function isStoreProfileComplete(profile?: StoreProfileLike | null) {
  const storeName = clean(profile?.store_name) || clean(profile?.name)
  const contact = hasContact(profile?.whatsapp_number) || hasContact(profile?.phone_number) || hasContact(profile?.phone)

  return Boolean(
    storeName &&
      clean(profile?.logo_url) &&
      clean(profile?.address) &&
      contact
  )
}
