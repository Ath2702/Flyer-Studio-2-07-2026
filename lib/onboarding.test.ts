import { describe, expect, it } from "vitest"

import {
  INDIA_STATES,
  isStoreOnboardingComplete,
  normalizeIndianMobile,
  validateStoreOnboardingInput,
} from "@/lib/onboarding"

describe("store onboarding", () => {
  it("keeps India states searchable in alphabetical order", () => {
    expect(INDIA_STATES).toContain("Maharashtra")
    expect(INDIA_STATES).toEqual([...INDIA_STATES].sort((a, b) => a.localeCompare(b)))
  })

  it("normalizes valid Indian mobile numbers", () => {
    expect(normalizeIndianMobile("9155555555")).toBe("+91 9155555555")
    expect(normalizeIndianMobile("+91 98765 43210")).toBe("+91 9876543210")
  })

  it("requires store name, mobile, Indian state, and legal acceptance", () => {
    expect(
      validateStoreOnboardingInput({
        storeName: "Fresh City Mart",
        mobile: "9876543210",
        countryCode: "IN",
        state: "Maharashtra",
        storeCategory: "Supermarket",
        acceptedTerms: true,
        acceptedPrivacy: true,
      })
    ).toEqual({
      ok: true,
      value: {
        storeName: "Fresh City Mart",
        mobile: "+91 9876543210",
        countryCode: "IN",
        state: "Maharashtra",
        storeCategory: "Supermarket",
      },
    })

    expect(
      validateStoreOnboardingInput({
        storeName: "Fresh City Mart",
        mobile: "9876543210",
        countryCode: "IN",
        state: "Maharashtra",
        acceptedTerms: true,
        acceptedPrivacy: false,
      })
    ).toMatchObject({ ok: false, errors: { acceptedPrivacy: "Accept the Privacy Policy to continue." } })
  })

  it("only treats rows with all mandatory profile and legal fields as complete", () => {
    expect(
      isStoreOnboardingComplete({
        name: "Fresh City Mart",
        whatsapp_number: "+91 9876543210",
        country_code: "IN",
        state: "Maharashtra",
        terms_accepted_at: "2026-07-01T00:00:00.000Z",
        privacy_accepted_at: "2026-07-01T00:00:00.000Z",
        onboarding_completed_at: "2026-07-01T00:00:00.000Z",
      })
    ).toBe(true)

    expect(
      isStoreOnboardingComplete({
        name: "Fresh City Mart",
        whatsapp_number: "+91 9876543210",
        country_code: "IN",
        state: "Maharashtra",
        terms_accepted_at: "2026-07-01T00:00:00.000Z",
        privacy_accepted_at: null,
        onboarding_completed_at: "2026-07-01T00:00:00.000Z",
      })
    ).toBe(false)
  })
})
