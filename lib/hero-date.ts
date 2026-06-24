import type { DateBadgePreset, DateContainerSettings } from "@/lib/types"

export const DEFAULT_DATE_CONTAINER_SETTINGS: DateContainerSettings = {
  enabled: false,
  text: "",
  position: "bottom-center",
  background_color: "#FFD700",
  text_color: "#111827",
  radius: 999,
  opacity: 1,
  font_size: 14,
}

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

function pad2(value: number) {
  return value < 10 ? `0${value}` : String(value)
}

/** Parse an ISO yyyy-mm-dd string into a local Date (no timezone surprises). */
function parseISODate(value: string | undefined | null): Date | null {
  if (!value) return null
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim())
  if (!match) return null
  const [, y, m, d] = match
  const date = new Date(Number(y), Number(m) - 1, Number(d))
  return Number.isNaN(date.getTime()) ? null : date
}

/** Format a local Date as ISO yyyy-mm-dd. */
export function toISODate(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

/**
 * Format a date range as e.g. "25 Feb – 02 Mar 2024".
 * - same month/year collapses to "25 – 28 Feb 2024"
 * - different years include both years
 * A single date (no end, or start === end) renders "25 Feb 2024".
 */
export function formatDateRange(start?: string | null, end?: string | null): string {
  const startDate = parseISODate(start)
  const endDate = parseISODate(end) ?? startDate
  if (!startDate) return ""

  const startDay = pad2(startDate.getDate())
  const endDay = endDate ? pad2(endDate.getDate()) : startDay
  const startMonth = MONTHS_SHORT[startDate.getMonth()]
  const endMonth = endDate ? MONTHS_SHORT[endDate.getMonth()] : startMonth
  const startYear = startDate.getFullYear()
  const endYear = endDate ? endDate.getFullYear() : startYear

  const sameDay = endDate ? toISODate(startDate) === toISODate(endDate) : true
  if (sameDay) return `${startDay} ${startMonth} ${startYear}`

  if (startYear !== endYear) {
    return `${startDay} ${startMonth} ${startYear} – ${endDay} ${endMonth} ${endYear}`
  }
  if (startMonth === endMonth) {
    return `${startDay} – ${endDay} ${endMonth} ${endYear}`
  }
  return `${startDay} ${startMonth} – ${endDay} ${endMonth} ${endYear}`
}

/** Resolve the [start, end] ISO range for a preset relative to `now`. */
export function resolvePresetRange(preset: DateBadgePreset, now: Date = new Date()): { start: string; end: string } {
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  if (preset === "today") {
    const iso = toISODate(base)
    return { start: iso, end: iso }
  }
  if (preset === "weekend") {
    // Upcoming (or current) Saturday → Sunday.
    const day = base.getDay() // 0 Sun … 6 Sat
    const daysUntilSat = (6 - day + 7) % 7
    const sat = new Date(base)
    sat.setDate(base.getDate() + daysUntilSat)
    const sun = new Date(sat)
    sun.setDate(sat.getDate() + 1)
    return { start: toISODate(sat), end: toISODate(sun) }
  }
  // "week": Monday → Sunday of the current week.
  const day = base.getDay()
  const mondayOffset = (day + 6) % 7 // days since Monday
  const monday = new Date(base)
  monday.setDate(base.getDate() - mondayOffset)
  const sunday = new Date(monday)
  sunday.setDate(monday.getDate() + 6)
  return { start: toISODate(monday), end: toISODate(sunday) }
}

/**
 * Resolve the display string for the date badge from its structured settings.
 * Precedence: advanced manual override → mode (preset/range/custom) → legacy text.
 * Old flyers (no mode) fall through to their stored free-text `text`.
 */
export function resolveDateBadgeText(
  settings: Partial<Pick<DateContainerSettings, "mode" | "preset" | "start_date" | "end_date" | "text" | "text_override">>,
  now: Date = new Date()
): string {
  const override = (settings.text_override ?? "").trim()
  if (override) return override

  switch (settings.mode) {
    case "preset": {
      const range = resolvePresetRange(settings.preset ?? "week", now)
      return formatDateRange(range.start, range.end)
    }
    case "range":
      return formatDateRange(settings.start_date, settings.end_date) || (settings.text ?? "").trim()
    case "custom":
      return (settings.text ?? "").trim()
    default:
      return (settings.text ?? "").trim()
  }
}

export function normalizeDateContainerSettings(
  settings: Partial<DateContainerSettings> | null | undefined,
  fallback?: {
    show_date_badge?: boolean
    dateBadgeVisible?: boolean
    offerDate?: string
    dateBadgeColor?: string
  }
): DateContainerSettings {
  const enabled = settings?.enabled ?? fallback?.show_date_badge ?? fallback?.dateBadgeVisible ?? DEFAULT_DATE_CONTAINER_SETTINGS.enabled

  return {
    ...DEFAULT_DATE_CONTAINER_SETTINGS,
    ...settings,
    enabled,
    text: settings?.text ?? fallback?.offerDate ?? DEFAULT_DATE_CONTAINER_SETTINGS.text,
    background_color: settings?.background_color ?? fallback?.dateBadgeColor ?? DEFAULT_DATE_CONTAINER_SETTINGS.background_color,
  }
}
