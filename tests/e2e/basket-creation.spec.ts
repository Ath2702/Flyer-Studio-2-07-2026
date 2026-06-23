import { expect, test } from "../helpers/e2e-fixtures"
import { createBasketViaUi } from "../helpers/e2e-actions"
import { readRowsByPrefix } from "../helpers/supabase-test-client"

test.describe("basket creation and product add", () => {
  test("creates a basket from UI products and persists basket items with sale prices", async ({
    page,
    supabaseAdmin,
    testData,
    authenticatedUser,
  }) => {
    await createBasketViaUi(page, testData)

    const baskets = await readRowsByPrefix<Record<string, unknown>>(
      supabaseAdmin,
      "baskets",
      "name",
      testData.prefix
    )
    const basket = baskets.find((row) => row.name === testData.basketTitle)
    expect(basket).toMatchObject({
      store_id: authenticatedUser.storeId,
      name: testData.basketTitle,
    })

    const { data: items, error } = await supabaseAdmin
      .from("basket_items")
      .select("*")
      .eq("basket_id", String(basket?.id))
      .order("position", { ascending: true })
    expect(error).toBeNull()
    expect(items).toHaveLength(3)
    expect(items?.[0]).toMatchObject({
      product_name: testData.products[0].name,
      price: testData.products[0].sale_price,
      mrp: testData.products[0].regular_price,
    })
  })
})
