import { expect, test } from "../helpers/e2e-fixtures"
import { getStoreByOwnerId } from "../helpers/supabase-test-client"

test.describe("billing and AI credits", () => {
  test("shows live plan pricing and decrements backend credit usage through the credits API", async ({
    page,
    supabaseAdmin,
    authenticatedUser,
  }) => {
    await page.goto("/billing")
    await expect(page.getByRole("heading", { name: /pick a plan/i })).toBeVisible()
    await expect(page.getByText("Rs. 1,499")).toBeVisible()
    await expect(page.getByText("Upgrade to Growth")).toBeVisible()
    await expect(page.getByText(/demo plan switcher/i)).toBeHidden()

    const update = await supabaseAdmin
      .from("stores")
      .update({
        plan: "growth",
        credits_used: 0,
        credits_reset_at: new Date().toISOString(),
      })
      .eq("id", authenticatedUser.storeId)
    expect(update.error?.message ?? null).toBeNull()

    const before = await getStoreByOwnerId<Record<string, unknown>>(supabaseAdmin, authenticatedUser.userId)
    const response = await page.request.post("/api/credits/use")
    expect(response.ok(), await response.text()).toBe(true)

    await expect.poll(async () => {
      const after = await getStoreByOwnerId<Record<string, unknown>>(supabaseAdmin, authenticatedUser.userId)
      return Number(after?.credits_used ?? 0)
    }).toBe(Number(before?.credits_used ?? 0) + 1)
  })
})
