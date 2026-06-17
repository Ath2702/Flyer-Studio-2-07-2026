import { expect, test } from "../helpers/e2e-fixtures"
import { createBasketDirectly } from "../helpers/e2e-actions"

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

test.describe("flyer creation from basket/template", () => {
  test("opens the editor with basket products and saves product state to the flyer row", async ({
    page,
    supabaseAdmin,
    testData,
    authenticatedUser,
  }) => {
    const basket = await createBasketDirectly(supabaseAdmin, authenticatedUser.storeId, testData)
    const response = await page.request.post("/api/flyers/create", {
      data: {
        templateSlug: "weekend-big-deals",
        title: testData.flyerTitle,
      },
    })
    expect(response.ok(), await response.text()).toBe(true)
    const { flyerId } = (await response.json()) as { flyerId: string }

    await page.goto(`/studio/${flyerId}`)
    await expect(page.getByTestId("studio-shell")).toBeVisible({ timeout: 20_000 })
    await page.getByRole("button", { name: /choose from baskets/i }).click()
    await expect(page.getByRole("heading", { name: /choose a basket/i })).toBeVisible()
    await page.getByRole("button", { name: new RegExp(escapeRegExp(basket.name), "i") }).click()
    await page.getByRole("button", { name: /replace products/i }).click()

    await expect(page.getByText(testData.products[0].name).first()).toBeVisible({ timeout: 20_000 })
    await expect(page.getByText(testData.products[1].name).first()).toBeVisible()

    await page.getByTestId("save-flyer").click()
    await expect(page.getByText(/^Saved$/i)).toBeVisible({ timeout: 20_000 })

    const { data: flyer, error } = await supabaseAdmin
      .from("flyers")
      .select("id, title, store_id, template_id, status, product_states, zones")
      .eq("id", flyerId)
      .single()
    expect(error).toBeNull()
    expect(flyer).toMatchObject({
      id: flyerId,
      store_id: authenticatedUser.storeId,
    })
    expect(typeof flyer?.title).toBe("string")
    expect(String(flyer?.title).length).toBeGreaterThan(0)
    expect(Array.isArray(flyer?.product_states)).toBe(true)
    expect(JSON.stringify(flyer?.product_states)).toContain(testData.products[0].name)
    expect(["draft", "saved", "unfinished"]).toContain(String(flyer?.status))
  })
})
