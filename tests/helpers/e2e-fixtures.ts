import { expect, test as base } from "@playwright/test"
import type { SupabaseClient } from "@supabase/supabase-js"

import {
  cleanupE2EData,
  createConfirmedTestUser,
  createSupabaseAdminClient,
  getStoreByOwnerId,
  upsertProductsForStore,
} from "./supabase-test-client"
import { makeE2ETestData, type E2ETestData } from "./test-data"

type E2EFixtures = {
  supabaseAdmin: SupabaseClient
  testData: E2ETestData
  authenticatedUser: {
    userId: string
    storeId: string
    email: string
    password: string
  }
}

export const test = base.extend<E2EFixtures>({
  supabaseAdmin: async ({}, use) => {
    const client = createSupabaseAdminClient()
    await use(client)
  },

  testData: async ({ supabaseAdmin }, use) => {
    const data = makeE2ETestData()
    await cleanupE2EData(supabaseAdmin, data.prefix, {
      emails: [data.email, data.alternateEmail],
    })
    await use(data)
    await cleanupE2EData(supabaseAdmin, data.prefix, {
      emails: [data.email, data.alternateEmail],
    })
  },

  authenticatedUser: async ({ page, supabaseAdmin, testData }, use) => {
    const { user, store } = await createConfirmedTestUser(supabaseAdmin, {
      email: testData.email,
      password: testData.password,
      storeName: testData.storeName,
      whatsappNumber: testData.storeWhatsApp,
      address: testData.storeAddress,
      primaryColor: testData.brandPrimaryColor,
      accentColor: testData.brandAccentColor,
    })

    await page.goto("/login")
    await expect(page.getByTestId("login-form")).toHaveAttribute("data-hydrated", "true")
    await page.getByTestId("login-email").fill(testData.email)
    await page.getByTestId("login-password").fill(testData.password)
    await page.getByTestId("login-submit").click()
    await page.waitForURL(/\/templates/, { timeout: 60_000 })
    await expect(page.getByTestId("nav-templates")).toBeVisible({ timeout: 30_000 })

    await use({
      userId: user.id,
      storeId: String(store.id),
      email: testData.email,
      password: testData.password,
    })
  },
})

export { expect }

export async function seedInventoryForAuthenticatedUser(
  supabaseAdmin: SupabaseClient,
  input: { userId: string; testData: E2ETestData }
) {
  const store = await getStoreByOwnerId<Record<string, unknown>>(supabaseAdmin, input.userId)
  if (!store?.id) throw new Error("Cannot seed inventory without a store")
  return upsertProductsForStore(supabaseAdmin, String(store.id), input.testData.products)
}
