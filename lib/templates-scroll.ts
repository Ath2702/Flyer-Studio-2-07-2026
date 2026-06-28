// Lightweight, deterministic persistence of the Templates browse view so that
// opening a template and coming back restores the user's scroll position and
// active filters/search instead of snapping to the top.
//
// Intentionally simple: one namespaced sessionStorage key, no router state, no
// effps. sessionStorage (not localStorage) so the restore is scoped to the tab
// session and a brand-new visit starts clean.

const TEMPLATES_VIEW_STATE_KEY = "alphenta.templates.scroll.v1"

export type TemplatesViewState = {
  scrollY: number
  query: string
  campaignType: string | null
  productCategory: string | null
  quickFilter: string | null
  languageFilter: string
  visibleCount?: number
  tab: string
}

export const DEFAULT_TEMPLATES_VIEW_STATE: TemplatesViewState = {
  scrollY: 0,
  query: "",
  campaignType: null,
  productCategory: null,
  quickFilter: null,
  languageFilter: "en",
  tab: "templates",
}

function isViewState(value: unknown): value is TemplatesViewState {
  if (!value || typeof value !== "object") return false
  const record = value as Record<string, unknown>
  return typeof record.scrollY === "number" && typeof record.query === "string"
}

export function saveTemplatesViewState(state: TemplatesViewState): void {
  if (typeof window === "undefined") return
  try {
    window.sessionStorage.setItem(TEMPLATES_VIEW_STATE_KEY, JSON.stringify(state))
  } catch {
    // Private mode / quota — restoring scroll is a nicety, never block navigation.
  }
}

export function loadTemplatesViewState(): TemplatesViewState | null {
  if (typeof window === "undefined") return null
  try {
    const raw = window.sessionStorage.getItem(TEMPLATES_VIEW_STATE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as unknown
    if (!isViewState(parsed)) return null
    return { ...DEFAULT_TEMPLATES_VIEW_STATE, ...parsed }
  } catch {
    return null
  }
}

export function clearTemplatesViewState(): void {
  if (typeof window === "undefined") return
  try {
    window.sessionStorage.removeItem(TEMPLATES_VIEW_STATE_KEY)
  } catch {
    // no-op
  }
}
