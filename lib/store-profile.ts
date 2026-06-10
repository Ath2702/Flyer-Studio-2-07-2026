"use client"

import React from "react"

import type { Lang } from "@/lib/types"

export type StoreCurrency = "INR" | "USD" | "AED" | "GBP"

export interface StoreProfile {
  name: string
  name_mr?: string
  tagline?: string
  tagline_mr?: string
  logo_url?: string
  whatsapp_number: string
  phone?: string
  email?: string
  address: string
  address_mr?: string
  city?: string
  pincode?: string
  primary_color: string
  accent_color: string
  default_paper_size: "A5" | "A4" | "A3"
  default_language: Lang
  price_code: string
  currency: StoreCurrency
  disclaimer: string
}

export const STORE_PROFILE_KEY = "shelfsnap_store_profile_v1"

export const DEFAULT_PROFILE: StoreProfile = {
  name: "My Store",
  whatsapp_number: "+91 ",
  address: "",
  primary_color: "#ED1648",
  accent_color: "#FFD700",
  default_paper_size: "A4",
  default_language: "en",
  price_code: "MRP",
  currency: "INR",
  disclaimer:
    "Offers valid during the specified dates. Prices subject to change. While stocks last. Images for illustration only.",
}

function getBrowserStorage() {
  if (typeof window === "undefined") return null

  try {
    return window.localStorage
  } catch {
    return null
  }
}

function normalizeProfile(profile: Partial<StoreProfile>): StoreProfile {
  const defaultLanguage: Lang = profile.default_language === "mr" ? "mr" : "en"

  return {
    ...DEFAULT_PROFILE,
    ...profile,
    name: profile.name?.slice(0, 120) || DEFAULT_PROFILE.name,
    name_mr: profile.name_mr?.slice(0, 120),
    tagline: profile.tagline?.slice(0, 100),
    tagline_mr: profile.tagline_mr?.slice(0, 100),
    address: profile.address?.slice(0, 250) ?? DEFAULT_PROFILE.address,
    address_mr: profile.address_mr?.slice(0, 250),
    default_language: defaultLanguage,
    price_code: (profile.price_code || DEFAULT_PROFILE.price_code).slice(0, 4),
    disclaimer: (profile.disclaimer || DEFAULT_PROFILE.disclaimer).slice(0, 300),
  }
}

export function getStoreProfile(): StoreProfile {
  const storage = getBrowserStorage()
  if (!storage) return DEFAULT_PROFILE

  try {
    const raw = storage.getItem(STORE_PROFILE_KEY)
    return raw ? normalizeProfile(JSON.parse(raw) as Partial<StoreProfile>) : DEFAULT_PROFILE
  } catch {
    return DEFAULT_PROFILE
  }
}

export function saveStoreProfile(profile: Partial<StoreProfile>) {
  const merged = normalizeProfile({ ...getStoreProfile(), ...profile })

  if (typeof window !== "undefined") {
    const storage = getBrowserStorage()

    if (storage) {
      try {
        storage.setItem(STORE_PROFILE_KEY, JSON.stringify(merged))
        window.dispatchEvent(new Event("store-profile-changed"))
      } catch {
        // Storage can be unavailable in private/sandboxed contexts; keep the in-memory save result usable.
      }
    }
  }

  return merged
}

export function useStoreProfile() {
  const [profile, setProfile] = React.useState<StoreProfile>(DEFAULT_PROFILE)

  React.useEffect(() => {
    const handler = () => setProfile(getStoreProfile())
    handler()
    window.addEventListener("store-profile-changed", handler)
    window.addEventListener("storage", handler)
    return () => {
      window.removeEventListener("store-profile-changed", handler)
      window.removeEventListener("storage", handler)
    }
  }, [])

  return profile
}
