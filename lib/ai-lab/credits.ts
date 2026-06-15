import type { AILabCredits } from "@/lib/ai-lab/types"

export const AI_LAB_CREDITS_KEY = "alphenta_ai_lab_credits_v1"
export const AI_LAB_CREDITS_CHANGED_EVENT = "ai-lab-credits-changed"
const GENERATIONS_LIMIT = 5
const EDITS_LIMIT = 3

function todayKey(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

function blankCredits(date = todayKey()): AILabCredits {
  return {
    date,
    generations_used: 0,
    generations_limit: GENERATIONS_LIMIT,
    edits: {},
  }
}

function cleanCount(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0
}

function normalizeCredits(value: Partial<AILabCredits> | null | undefined): AILabCredits {
  const today = todayKey()
  if (!value || value.date !== today) return blankCredits(today)

  const edits: Record<string, number> = {}
  if (value.edits && typeof value.edits === "object") {
    Object.entries(value.edits).forEach(([flyerId, count]) => {
      edits[flyerId] = Math.min(EDITS_LIMIT, cleanCount(count))
    })
  }

  return {
    date: today,
    generations_used: Math.min(GENERATIONS_LIMIT, cleanCount(value.generations_used)),
    generations_limit: GENERATIONS_LIMIT,
    edits,
  }
}

function storage() {
  if (typeof window === "undefined") return null
  try {
    return window.localStorage
  } catch {
    return null
  }
}

function notifyCreditsChange() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(AI_LAB_CREDITS_CHANGED_EVENT))
  }
}

function writeCredits(credits: AILabCredits) {
  const target = storage()
  if (target) {
    target.setItem(AI_LAB_CREDITS_KEY, JSON.stringify(credits))
    notifyCreditsChange()
  }
  return credits
}

export function readAILabCredits(): AILabCredits {
  const target = storage()
  if (!target) return blankCredits()

  try {
    const raw = target.getItem(AI_LAB_CREDITS_KEY)
    const normalized = normalizeCredits(raw ? (JSON.parse(raw) as Partial<AILabCredits>) : null)
    if (!raw || JSON.parse(raw).date !== normalized.date) {
      writeCredits(normalized)
    }
    return normalized
  } catch {
    return writeCredits(blankCredits())
  }
}

export function canGenerate(): boolean {
  const credits = readAILabCredits()
  return credits.generations_used < credits.generations_limit
}

export function canEdit(flyerId: string): boolean {
  return getEditsRemaining(flyerId) > 0
}

export function consumeGeneration(): void {
  const credits = readAILabCredits()
  writeCredits({
    ...credits,
    generations_used: Math.min(credits.generations_limit, credits.generations_used + 1),
  })
}

export function consumeEdit(flyerId: string): void {
  const credits = readAILabCredits()
  writeCredits({
    ...credits,
    edits: {
      ...credits.edits,
      [flyerId]: Math.min(EDITS_LIMIT, (credits.edits[flyerId] ?? 0) + 1),
    },
  })
}

export function getGenerationsRemaining(): number {
  const credits = readAILabCredits()
  return Math.max(0, credits.generations_limit - credits.generations_used)
}

export function getEditsRemaining(flyerId: string): number {
  const credits = readAILabCredits()
  return Math.max(0, EDITS_LIMIT - (credits.edits[flyerId] ?? 0))
}
