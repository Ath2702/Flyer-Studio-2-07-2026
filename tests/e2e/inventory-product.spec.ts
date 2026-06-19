import { expect, test } from "../helpers/e2e-fixtures"
import { readRowsByPrefix } from "../helpers/supabase-test-client"

test.describe("inventory product creation", () => {
  test("creates a product through the inventory backend and verifies persisted prices/category", async ({
    page,
    supabaseAdmin,
    testData,
    authenticatedUser,
  }) => {
    await page.goto("/inventory")
    await expect(page.getByRole("heading", { name: /^inventory$/i })).toBeVisible()

    const product = testData.products[0]
    const response = await page.request.post("/api/inventory/bulk-insert", {
      data: {
        store_id: authenticatedUser.storeId,
        products: [product],
      },
    })
    expect(response.ok(), await response.text()).toBe(true)

    const rows = await readRowsByPrefix<Record<string, unknown>>(
      supabaseAdmin,
      "products",
      "name",
      testData.prefix
    )
    const saved = rows.find((row) => row.name === product.name)

    expect(saved).toMatchObject({
      store_id: authenticatedUser.storeId,
      name: product.name,
      category: product.category,
    })
    expect(Number(saved?.sale_price)).toBe(product.sale_price)
    expect(Number(saved?.regular_price)).toBe(product.regular_price)
    expect(saved).toHaveProperty("image_url")
  })
})
