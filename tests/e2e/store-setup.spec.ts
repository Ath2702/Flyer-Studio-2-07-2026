import { expect, test } from "../helpers/e2e-fixtures"
import { saveStoreSettings } from "../helpers/e2e-actions"
import { getStoreByOwnerId } from "../helpers/supabase-test-client"

test.describe("store setup", () => {
  test("saves store identity, contact, address, and brand colors to Supabase", async ({
    page,
    supabaseAdmin,
    testData,
    authenticatedUser,
  }) => {
    await saveStoreSettings(page, testData)

    await expect
      .poll(
        async () => {
          const store = await getStoreByOwnerId<Record<string, unknown>>(supabaseAdmin, authenticatedUser.userId)
          return {
            name: store?.name,
            address: store?.address,
            whatsapp: store?.whatsapp_number,
            primary: store?.brand_primary_color,
            accent: store?.brand_accent_color,
          }
        },
        { timeout: 20_000 }
      )
      .toMatchObject({
        name: testData.updatedStoreName,
        address: testData.storeAddress,
        whatsapp: testData.storeWhatsApp,
        primary: testData.brandPrimaryColor,
        accent: testData.brandAccentColor,
      })
  })
})
