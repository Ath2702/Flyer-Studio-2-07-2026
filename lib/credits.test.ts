import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { consumeTrialCredit } from "@/lib/credits"

type TrialStoreRow = {
  id: string
  account_status: string
  plan: string
  plan_expires_at: string | null
  trial_credits_total: number
  trial_credits_used: number
  trial_started_at: string | null
  trial_expires_at: string | null
  trial_templates_used: string[]
}

function clientFor(row: TrialStoreRow) {
  const updates: Record<string, unknown>[] = []
  const query = {
    select: vi.fn(() => query),
    eq: vi.fn(() => query),
    maybeSingle: vi.fn(async () => ({ data: row, error: null })),
    update: vi.fn((payload: Record<string, unknown>) => {
      updates.push(payload)
      Object.assign(row, payload)
      return query
    }),
  }

  return {
    client: { from: vi.fn(() => query) },
    updates,
  }
}

function trialStore(overrides: Partial<TrialStoreRow> = {}): TrialStoreRow {
  return {
    id: "store-1",
    account_status: "approved",
    plan: "starter",
    plan_expires_at: null,
    trial_credits_total: 3,
    trial_credits_used: 0,
    trial_started_at: "2026-06-28T00:00:00.000Z",
    trial_expires_at: "2026-07-01T00:00:00.000Z",
    trial_templates_used: [],
    ...overrides,
  }
}

describe("trial credit flow", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-06-28T00:00:00.000Z"))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it("increments trial usage when a template is opened for the first time", async () => {
    const { client, updates } = clientFor(trialStore())

    const result = await consumeTrialCredit(client as never, "user-1", "template-1")

    expect(result).toMatchObject({
      ok: true,
      alreadyUsed: false,
      state: {
        trialCreditsUsed: 1,
        trialCreditsRemaining: 2,
        trialTemplatesUsed: ["template-1"],
      },
    })
    expect(updates).toContainEqual({
      trial_credits_used: 1,
      trial_templates_used: ["template-1"],
    })
  })

  it("lets self-serve pending accounts use their trial credits", async () => {
    const { client, updates } = clientFor(trialStore({ account_status: "pending_approval" }))

    const result = await consumeTrialCredit(client as never, "user-1", "template-1")

    expect(result).toMatchObject({
      ok: true,
      alreadyUsed: false,
      state: {
        trialCreditsUsed: 1,
        trialCreditsRemaining: 2,
        trialTemplatesUsed: ["template-1"],
      },
    })
    expect(updates).toContainEqual({
      trial_credits_used: 1,
      trial_templates_used: ["template-1"],
    })
  })

  it("does not consume a second credit for an already opened template", async () => {
    const { client, updates } = clientFor(trialStore({
      trial_credits_used: 1,
      trial_templates_used: ["template-1"],
    }))

    const result = await consumeTrialCredit(client as never, "user-1", "template-1")

    expect(result).toMatchObject({
      ok: true,
      alreadyUsed: true,
      state: {
        trialCreditsUsed: 1,
        trialCreditsRemaining: 2,
        trialTemplatesUsed: ["template-1"],
      },
    })
    expect(updates).toHaveLength(0)
  })

  it("rejects new templates when trial credits are exhausted", async () => {
    const { client, updates } = clientFor(trialStore({
      trial_credits_used: 3,
      trial_templates_used: ["template-1", "template-2", "template-3"],
    }))

    const result = await consumeTrialCredit(client as never, "user-1", "template-4")

    expect(result).toMatchObject({
      ok: false,
      reason: "trial_exhausted",
      state: {
        trialCreditsUsed: 3,
        trialCreditsRemaining: 0,
      },
    })
    expect(updates).toHaveLength(0)
  })
})
