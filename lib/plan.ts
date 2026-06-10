export type Plan = "starter" | "growth" | "pro"

export const PLAN_LIMITS: Record<Plan, { creditsPerMonth: number; watermark: boolean; unlimited: boolean }> = {
  starter: { creditsPerMonth: 1, watermark: true, unlimited: false },
  growth: { creditsPerMonth: 10, watermark: false, unlimited: false },
  pro: { creditsPerMonth: Infinity, watermark: false, unlimited: true },
}

export function isPlan(value: unknown): value is Plan {
  return value === "starter" || value === "growth" || value === "pro"
}
