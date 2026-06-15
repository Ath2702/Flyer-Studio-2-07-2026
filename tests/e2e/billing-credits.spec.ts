import { expect, test } from "../helpers/e2e-fixtures"
import { getStoreByOwnerId } from "../helpers/supabase-test-client"

test.describe("billing and AI credits", () => {
  test("shows demo plan state and decrements backend credit usage through the credits API", async ({
    page,
    supabaseAdmin,
    authenticatedUser,
  }) => {
    await page.goto("/billing")
    await expect(page.getByRole("heading", { name: /pick a plan/i })).toBeVisible()
    await page.getByTestId("demo-plan-pro").click()

    await expect.poll(async () =>
      page.evaluate(() => window.localStorage.getItem("alphenta_demo_billing_entitlements_v1"))
    ).toContain('"plan":"pro"')

    const before = await getStoreByOwnerId<Record<string, unknown>>(supabaseAdmin, authenticatedUser.userId)
    const response = await page.request.post("/api/credits/use")
    expect(response.ok(), await response.text()).toBe(true)

    await expect.poll(async () => {
      const after = await getStoreByOwnerId<Record<string, unknown>>(supabaseAdmin, authenticatedUser.userId)
      return Number(after?.credits_used ?? 0)
    }).toBe(Number(before?.credits_used ?? 0) + 1)
  })
})
