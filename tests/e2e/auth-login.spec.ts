import { expect, test } from "../helpers/e2e-fixtures"
import { createConfirmedTestUser, getStoreByOwnerId } from "../helpers/supabase-test-client"

test.describe("auth and login", () => {
  test("logs in with a confirmed test user and links the store owner_id", async ({ page, supabaseAdmin, testData }) => {
    const { user } = await createConfirmedTestUser(supabaseAdmin, {
      email: testData.email,
      password: testData.password,
      storeName: testData.storeName,
      whatsappNumber: testData.storeWhatsApp,
      address: testData.storeAddress,
    })

    await page.goto("/login")
    await expect(page.getByTestId("login-form")).toHaveAttribute("data-hydrated", "true")
    await page.getByTestId("login-email").fill(testData.email)
    await page.getByTestId("login-password").fill(testData.password)
    await page.getByTestId("login-submit").click()

    await page.waitForURL(/\/templates/, { timeout: 60_000 })
    await expect(page.getByTestId("nav-templates")).toBeVisible({ timeout: 30_000 })

    const store = await getStoreByOwnerId<Record<string, unknown>>(supabaseAdmin, user.id)
    expect(store).toMatchObject({
      owner_id: user.id,
      name: testData.storeName,
    })
  })
})
