"use client"

import React from "react"

import { getCurrencySymbol } from "@/lib/currency"
import type { Lang } from "@/lib/types"

export type StoreCurrency = "INR" | "USD" | "AED" | "GBP" | "EUR"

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
  country_code: string
  state?: string
  store_category?: string
  primary_color: string
  accent_color: string
  default_paper_size: "A5" | "A4" | "A3"
  default_language: Lang
  price_code: string
  currency: StoreCurrency
  currency_symbol: string
  disclaimer: string
}

export const STORE_PROFILE_KEY = "shelfsnap_store_profile_v1"

export const DEFAULT_PROFILE: StoreProfile = {
  name: "My Store",
  whatsapp_number: "+91 ",
  address: "",
  country_code: "IN",
  primary_color: "#ED1648",
  accent_color: "#FFD700",
  default_paper_size: "A4",
  default_language: "en",
  price_code: "MRP",
  currency: "INR",
  currency_symbol: "₹",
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
  const defaultLanguage: Lang = profile.default_language === "mr" || profile.default_language === "hi" ? profile.default_language : "en"
  const currency = profile.currency ?? DEFAULT_PROFILE.currency
  const countryCode = profile.country_code?.trim().toUpperCase() || (currency === "INR" ? "IN" : DEFAULT_PROFILE.country_code)

  return {
    ...DEFAULT_PROFILE,
    ...profile,
    name: profile.name?.slice(0, 120) || DEFAULT_PROFILE.name,
    name_mr: profile.name_mr?.slice(0, 120),
    tagline: profile.tagline?.slice(0, 100),
    tagline_mr: profile.tagline_mr?.slice(0, 100),
    address: profile.address?.slice(0, 250) ?? DEFAULT_PROFILE.address,
    address_mr: profile.address_mr?.slice(0, 250),
    country_code: countryCode.slice(0, 2),
    state: profile.state?.slice(0, 80),
    store_category: profile.store_category?.slice(0, 80),
    default_language: defaultLanguage,
    price_code: (profile.price_code || DEFAULT_PROFILE.price_code).slice(0, 4),
    currency,
    currency_symbol: (profile.currency_symbol || getCurrencySymbol(currency)).slice(0, 8),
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

  void saveStoreProfileToSupabase(merged).catch(() => {})

  return merged
}

// `stores` columns that exist in supabase/schema.sql. Fields like phone/email/
// city/pincode/disclaimer aren't in the schema yet so they stay localStorage-only.
export async function loadStoreProfileFromSupabase(): Promise<Partial<StoreProfile> | null> {
  try {
    const { getBrowserSupabase } = await import("@/lib/supabase/client")
    const supabase = getBrowserSupabase()
    if (!supabase) return null

    const { data: sessionResult } = await supabase.auth.getSession()
    const user = sessionResult.session?.user
    if (!user) return null

    const { data, error } = await supabase
      .from("stores")
      .select(
        "name, name_mr, tagline, tagline_mr, logo_url, brand_primary_color, brand_accent_color, whatsapp_number, address, address_mr, country_code, state, store_category, currency, price_code, default_paper_size, default_language"
      )
      .eq("owner_id", user.id)
      .maybeSingle()

    if (error || !data) return null

    const remote: Partial<StoreProfile> = {
      name: data.name as string,
      name_mr: (data.name_mr as string | null) ?? undefined,
      tagline: (data.tagline as string | null) ?? undefined,
      tagline_mr: (data.tagline_mr as string | null) ?? undefined,
      logo_url: (data.logo_url as string | null) ?? undefined,
      primary_color: (data.brand_primary_color as string | null) ?? DEFAULT_PROFILE.primary_color,
      accent_color: (data.brand_accent_color as string | null) ?? DEFAULT_PROFILE.accent_color,
      whatsapp_number: (data.whatsapp_number as string | null) ?? DEFAULT_PROFILE.whatsapp_number,
      address: (data.address as string | null) ?? DEFAULT_PROFILE.address,
      address_mr: (data.address_mr as string | null) ?? undefined,
      country_code: (data.country_code as string | null) ?? DEFAULT_PROFILE.country_code,
      state: (data.state as string | null) ?? undefined,
      store_category: (data.store_category as string | null) ?? undefined,
      currency: ((data.currency as StoreCurrency | null) ?? DEFAULT_PROFILE.currency),
      price_code: (data.price_code as string | null) ?? DEFAULT_PROFILE.price_code,
      default_paper_size: ((data.default_paper_size as StoreProfile["default_paper_size"] | null) ?? DEFAULT_PROFILE.default_paper_size),
      default_language: ((data.default_language as Lang | null) ?? DEFAULT_PROFILE.default_language),
    }

    return remote
  } catch {
    return null
  }
}

export async function saveStoreProfileToSupabase(profile: Partial<StoreProfile>): Promise<void> {
  try {
    const { getBrowserSupabase } = await import("@/lib/supabase/client")
    const supabase = getBrowserSupabase()
    if (!supabase) return

    const { data: sessionResult } = await supabase.auth.getSession()
    const user = sessionResult.session?.user
    if (!user) return

    await supabase
      .from("stores")
      .update({
        name: profile.name,
        name_mr: profile.name_mr ?? null,
        tagline: profile.tagline ?? null,
        tagline_mr: profile.tagline_mr ?? null,
        logo_url: profile.logo_url ?? null,
        brand_primary_color: profile.primary_color,
        brand_accent_color: profile.accent_color,
        whatsapp_number: profile.whatsapp_number,
        address: profile.address,
        address_mr: profile.address_mr ?? null,
        country_code: profile.country_code,
        state: profile.state ?? null,
        store_category: profile.store_category ?? null,
        currency: profile.currency,
        price_code: profile.price_code,
        default_paper_size: profile.default_paper_size,
        default_language: profile.default_language,
      })
      .eq("owner_id", user.id)
  } catch {
    // Store profile sync is best-effort; local state remains the source for UI editing.
  }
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
