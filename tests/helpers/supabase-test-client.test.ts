import { describe, expect, it } from "vitest"

import {
  E2E_PRODUCTION_REFUSAL_MESSAGE,
  looksLikeProductionSupabaseUrl,
  parseSupabaseStoragePublicUrl,
  validateE2EEnvironment,
} from "./supabase-test-client"

describe("Supabase E2E safety guard", () => {
  it("refuses a cloud Supabase URL unless the test-only acknowledgement is present", () => {
    expect(looksLikeProductionSupabaseUrl("https://abcd.supabase.co", {})).toBe(true)
    expect(looksLikeProductionSupabaseUrl("http://127.0.0.1:54321", {})).toBe(false)
  })

  it("refuses explicit production URLs even when the safety acknowledgement is present", () => {
    expect(
      looksLikeProductionSupabaseUrl("https://prod-ref.supabase.co", {
        E2E_DATABASE_SAFETY_ACK: "test-only",
        PRODUCTION_SUPABASE_URL: "https://prod-ref.supabase.co",
      })
    ).toBe(true)
  })

  it("validates the required .env.test Supabase keys", () => {
    expect(() => validateE2EEnvironment({}, ".env.test")).toThrow(E2E_PRODUCTION_REFUSAL_MESSAGE)

    expect(
      validateE2EEnvironment(
        {
          NEXT_PUBLIC_SUPABASE_URL: "https://test-ref.supabase.co",
          NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon",
          SUPABASE_SERVICE_ROLE_KEY: "service-role",
          E2E_DATABASE_SAFETY_ACK: "test-only",
          NEXT_PUBLIC_APP_URL: "http://localhost:3010",
        },
        ".env.test"
      )
    ).toMatchObject({
      supabaseUrl: "https://test-ref.supabase.co",
      anonKey: "anon",
      serviceRoleKey: "service-role",
      appUrl: "http://localhost:3010",
    })
  })

  it("refuses placeholder keys in .env.test", () => {
    expect(() =>
      validateE2EEnvironment(
        {
          NEXT_PUBLIC_SUPABASE_URL: "https://test-ref.supabase.co",
          NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon",
          SUPABASE_SERVICE_ROLE_KEY: "replace-with-test-service-role-key",
          E2E_DATABASE_SAFETY_ACK: "test-only",
        },
        ".env.test"
      )
    ).toThrow("Replace placeholder Supabase keys in .env.test")
  })

  it("parses Supabase public storage URLs for object existence assertions", () => {
    expect(
      parseSupabaseStoragePublicUrl("https://test.supabase.co/storage/v1/object/public/flyers-generated/e2e/a.png")
    ).toEqual({ bucket: "flyers-generated", path: "e2e/a.png" })
    expect(parseSupabaseStoragePublicUrl("https://example.com/not-storage")).toBeNull()
  })
})
