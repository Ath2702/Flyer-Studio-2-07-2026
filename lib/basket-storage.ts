// Tiny localStorage cache so the flyer editor can offer baskets immediately
// without round-tripping when the dropdown opens.

import type { BasketSummary, BasketWithItems } from "./baskets"

const RECENT_BASKETS_KEY = "shelfsnap_recent_basket_v1"
const BASKET_DRAFT_KEY_PREFIXES = ["flayer:basket-draft:new", "flyer:basket-draft:new"] as const
export const BASKETS_CHANGED_EVENT = "basket-changed"

// Wipe every shelfsnap-owned localStorage key. Called on logout so that signing
// in as a different user on the same browser cannot reveal the previous user's
// recent baskets, draft flyers, inventory cache, image library, etc. RLS already
// stops cross-tenant DB reads — this is the client-side mirror of that promise.
export function clearShelfsnapLocalState() {
  if (typeof window === "undefined") return
  try {
    const keysToRemove: string[] = []
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (!key) continue
      if (
        key.startsWith("shelfsnap_") ||
        key.startsWith("ai_lab_") ||
        BASKET_DRAFT_KEY_PREFIXES.some((prefix) => key.startsWith(`${prefix}:`)) ||
        key === "supabase_templates_v1" ||
        key === "template_broken_image_urls_v1"
      ) {
        keysToRemove.push(key)
      }
    }
    keysToRemove.forEach((key) => localStorage.removeItem(key))
  } catch {
    // Quota / private mode — best-effort cleanup.
  }
}

export function dispatchBasketsChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(BASKETS_CHANGED_EVENT))
  }
}

export function rememberRecentBasket(basket: BasketSummary | BasketWithItems) {
  try {
    localStorage.setItem(
      RECENT_BASKETS_KEY,
      JSON.stringify({ id: basket.id, name: basket.name, savedAt: new Date().toISOString() })
    )
  } catch {
    // ignore
  } finally {
    dispatchBasketsChanged()
  }
}

export function getRecentBasket(): { id: string; name: string; savedAt: string } | null {
  try {
    const raw = localStorage.getItem(RECENT_BASKETS_KEY)
    if (!raw) return null
    return JSON.parse(raw)
  } catch {
    return null
  }
}
