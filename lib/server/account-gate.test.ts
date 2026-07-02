import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { resolveAccountAccess } from "@/lib/server/account-gate"

const NOW = new Date("2026-06-28T00:00:00.000Z")

type StoreRow = {
  id: string
  account_status: string | null
  signup_source: string | null
  plan: string | null
  plan_expires_at: string | null
  trial_credits_total: number | null
  trial_credits_used: number | null
  trial_started_at: string | null
  trial_expires_at: string | null
  access_locked_at: string | null
}

function store(overrides: Partial<StoreRow> = {}): StoreRow {
  return {
    id: "store-1",
    account_status: "approved",
    signup_source: "direct",
    plan: "starter",
    plan_expires_at: null,
    trial_credits_total: 3,
    trial_credits_used: 0,
    trial_started_at: null,
    trial_expires_at: null,
    access_locked_at: null,
    ...overrides,
  }
}

function supabaseFor(row: StoreRow | null) {
  const updates: Record<string, unknown>[] = []
  const query = {
    select: vi.fn(() => query),
    eq: vi.fn(() => query),
    maybeSingle: vi.fn(async () => ({ data: row, error: null })),
    update: vi.fn((payload: Record<string, unknown>) => {
      updates.push(payload)
      return query
    }),
  }

  return {
    client: { from: vi.fn(() => query) },
    updates,
  }
}

describe("resolveAccountAccess", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it("treats pending approval accounts as normal self-serve trial accounts", async () => {
    const { client } = supabaseFor(store({
      account_status: "pending_approval",
      trial_started_at: "2026-06-28T00:00:00.000Z",
      trial_expires_at: "2026-07-01T00:00:00.000Z",
      trial_credits_used: 1,
    }))

    const access = await resolveAccountAccess(client as never, "user-1")

    expect(access).toMatchObject({
      status: "trial",
      canUseEditor: true,
      canExport: true,
      canDownload: true,
      canPreview: true,
      trialCreditsRemaining: 2,
      trialDaysRemaining: 3,
      lockoutCountdownDays: 0,
    })
  })

  it("allows approved users during an active trial with remaining template credits", async () => {
    const { client } = supabaseFor(store({
      trial_started_at: "2026-06-28T00:00:00.000Z",
      trial_expires_at: "2026-07-01T00:00:00.000Z",
      trial_credits_used: 1,
    }))

    const access = await resolveAccountAccess(client as never, "user-1")

    expect(access).toMatchObject({
      status: "trial",
      canUseEditor: true,
      canExport: true,
      canDownload: true,
      canPreview: true,
      trialCreditsRemaining: 2,
      trialDaysRemaining: 3,
      lockoutCountdownDays: 0,
    })
  })

  it("returns a trial-expired countdown after expiry", async () => {
    const { client } = supabaseFor(store({
      trial_started_at: "2026-06-24T00:00:00.000Z",
      trial_expires_at: "2026-06-27T00:00:00.000Z",
    }))

    const access = await resolveAccountAccess(client as never, "user-1")

    expect(access).toMatchObject({
      status: "trial_expired",
      canUseEditor: false,
      canExport: false,
      canDownload: false,
      canPreview: true,
      lockoutCountdownDays: 4,
    })
  })

  it("keeps the lockout countdown in the 1-5 day range", async () => {
    const { client } = supabaseFor(store({
      trial_started_at: "2026-06-20T00:00:00.000Z",
      trial_expires_at: "2026-06-23T00:00:00.000Z",
    }))

    const access = await resolveAccountAccess(client as never, "user-1")

    expect(access?.status).toBe("trial_expired")
    expect(access?.lockoutCountdownDays).toBe(1)
  })

  it("auto-locks starter trial accounts after the grace window", async () => {
    const { client, updates } = supabaseFor(store({
      trial_started_at: "2026-06-19T00:00:00.000Z",
      trial_expires_at: "2026-06-22T00:00:00.000Z",
    }))

    const access = await resolveAccountAccess(client as never, "user-1")

    expect(access).toMatchObject({
      status: "locked",
      canUseEditor: false,
      canExport: false,
      canDownload: false,
      canPreview: false,
      lockoutCountdownDays: 0,
    })
    expect(updates).toContainEqual({
      account_status: "locked",
      access_locked_at: NOW.toISOString(),
    })
  })

  it("returns locked state for already locked accounts", async () => {
    const { client } = supabaseFor(store({ account_status: "locked", access_locked_at: "2026-06-27T00:00:00.000Z" }))

    const access = await resolveAccountAccess(client as never, "user-1")

    expect(access).toMatchObject({
      status: "locked",
      canUseEditor: false,
      canExport: false,
      canDownload: false,
      canPreview: false,
    })
  })

  it("allows paid plans with a future expiry", async () => {
    const { client } = supabaseFor(store({ plan: "growth", plan_expires_at: "2026-07-28T00:00:00.000Z" }))

    const access = await resolveAccountAccess(client as never, "user-1")

    expect(access).toMatchObject({
      status: "active",
      canUseEditor: true,
      canExport: true,
      canDownload: true,
      canPreview: true,
    })
  })

  it("treats starter accounts without trial dates as explicit free plan", async () => {
    const { client } = supabaseFor(store())

    const access = await resolveAccountAccess(client as never, "user-1")

    expect(access).toMatchObject({
      status: "free",
      canUseEditor: true,
      canExport: true,
      canDownload: true,
      canPreview: true,
      trialCreditsRemaining: 0,
      trialDaysRemaining: 0,
    })
  })

  it("gives the demo account active access even after trial expiry", async () => {
    const { client } = supabaseFor(store({
      account_status: "locked",
      trial_started_at: "2026-06-19T00:00:00.000Z",
      trial_expires_at: "2026-06-22T00:00:00.000Z",
    }))

    const access = await resolveAccountAccess(client as never, "demo-user", {
      accountEmail: "Demo@ShelfSnap.App",
    })

    expect(access).toMatchObject({
      status: "active",
      canUseEditor: true,
      canExport: true,
      canDownload: true,
      canPreview: true,
    })
  })
})
