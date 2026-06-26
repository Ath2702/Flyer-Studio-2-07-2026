// Tiny localStorage cache so the flyer editor can offer baskets immediately
// without round-tripping when the dropdown opens.

import type { BasketSummary, BasketWithItems } from "./baskets"

const RECENT_BASKETS_KEY = "shelfsnap_recent_basket_v1"
export const BASKETS_CHANGED_EVENT = "basket-changed"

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
