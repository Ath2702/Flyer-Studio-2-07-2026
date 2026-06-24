import { describe, expect, it } from "vitest"

import { formatDateRange, resolveDateBadgeText, resolvePresetRange, toISODate } from "@/lib/hero-date"

// Wednesday 28 Feb 2024 — used as a fixed "now" for deterministic preset ranges.
const NOW = new Date(2024, 1, 28)

describe("formatDateRange", () => {
  it("formats a cross-month range", () => {
    expect(formatDateRange("2024-02-25", "2024-03-02")).toBe("25 Feb – 02 Mar 2024")
  })

  it("collapses a same-month range", () => {
    expect(formatDateRange("2024-02-25", "2024-02-28")).toBe("25 – 28 Feb 2024")
  })

  it("renders a single day when start === end (or no end)", () => {
    expect(formatDateRange("2024-02-25", "2024-02-25")).toBe("25 Feb 2024")
    expect(formatDateRange("2024-02-25")).toBe("25 Feb 2024")
  })

  it("includes both years when the range spans a year boundary", () => {
    expect(formatDateRange("2024-12-30", "2025-01-02")).toBe("30 Dec 2024 – 02 Jan 2025")
  })

  it("returns an empty string for invalid input", () => {
    expect(formatDateRange("", "")).toBe("")
    expect(formatDateRange("not-a-date")).toBe("")
  })
})

describe("resolvePresetRange", () => {
  it("today is a single day", () => {
    const range = resolvePresetRange("today", NOW)
    expect(range.start).toBe(toISODate(NOW))
    expect(range.end).toBe(toISODate(NOW))
  })

  it("weekend is the upcoming Sat–Sun", () => {
    expect(resolvePresetRange("weekend", NOW)).toEqual({ start: "2024-03-02", end: "2024-03-03" })
  })

  it("week is Mon–Sun of the current week", () => {
    expect(resolvePresetRange("week", NOW)).toEqual({ start: "2024-02-26", end: "2024-03-03" })
  })
})

describe("resolveDateBadgeText", () => {
  it("falls back to legacy free text when no mode is set", () => {
    expect(resolveDateBadgeText({ text: "Valid this week" }, NOW)).toBe("Valid this week")
  })

  it("uses the custom text in custom mode", () => {
    expect(resolveDateBadgeText({ mode: "custom", text: "Festive Days" }, NOW)).toBe("Festive Days")
  })

  it("lets the advanced manual override beat the mode", () => {
    expect(
      resolveDateBadgeText({ mode: "preset", preset: "week", text_override: "Mega Sale" }, NOW)
    ).toBe("Mega Sale")
  })

  it("formats a preset relative to now", () => {
    expect(resolveDateBadgeText({ mode: "preset", preset: "today" }, NOW)).toBe("28 Feb 2024")
  })

  it("formats an explicit range", () => {
    expect(
      resolveDateBadgeText({ mode: "range", start_date: "2024-02-25", end_date: "2024-03-02" }, NOW)
    ).toBe("25 Feb – 02 Mar 2024")
  })
})
