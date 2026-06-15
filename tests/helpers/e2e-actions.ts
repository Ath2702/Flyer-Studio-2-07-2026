import { expect, type Locator, type Page } from "@playwright/test"
import type { SupabaseClient } from "@supabase/supabase-js"

import type { E2ETestData } from "./test-data"

export async function fillIfPresent(locator: Locator, value: string) {
  if ((await locator.count()) === 0) return false
  await locator.first().fill(value)
  return true
}

export async function clickIfPresent(locator: Locator) {
  if ((await locator.count()) === 0) return false
  await locator.first().click()
  return true
}

export async function saveStoreSettings(page: Page, data: E2ETestData) {
  await page.goto("/store")
  await expect(page.getByRole("heading", { name: /store settings/i })).toBeVisible()

  await fillIfPresent(page.locator("#store-name"), data.updatedStoreName)
  await fillIfPresent(page.locator("#store-phone"), data.storePhone)
  await fillIfPresent(page.locator("#store-whatsapp"), "9876543210")
  await fillIfPresent(page.locator("#store-address"), data.storeAddress)
  await fillIfPresent(page.locator("#primary-color"), data.brandPrimaryColor)
  await fillIfPresent(page.locator("#accent-color"), data.brandAccentColor)

  await page.getByTestId("save-store").click()
}

export async function createBasketViaUi(page: Page, data: E2ETestData, name = data.basketTitle) {
  await page.goto("/baskets/new")
  await expect(page.getByRole("heading", { name: /create basket/i })).toBeVisible()
  await page.getByTestId("basket-name").fill(name)

  for (let index = 0; index < 3; index += 1) {
    if (index > 0) {
      await page.getByRole("button", { name: /add empty slot/i }).click()
    }
    await page.getByPlaceholder("Product name").nth(index).fill(data.products[index].name)
    await page.getByTestId("product-sale-price").nth(index).fill(String(data.products[index].sale_price))
    await page.getByTestId("product-mrp").nth(index).fill(String(data.products[index].regular_price))
  }

  await page.getByTestId("save-basket").click()
  await expect(page).toHaveURL(/\/baskets$/)
}

export async function createBasketDirectly(
  supabaseAdmin: SupabaseClient,
  storeId: string,
  data: E2ETestData,
  name = data.basketTitle
) {
  const basketResult = await supabaseAdmin
    .from("baskets")
    .insert({ store_id: storeId, name })
    .select("id, name, store_id")
    .single()
  if (basketResult.error || !basketResult.data) {
    throw new Error(`Create basket directly: ${basketResult.error?.message ?? "No basket returned"}`)
  }

  const itemResult = await supabaseAdmin.from("basket_items").insert(
    data.products.slice(0, 4).map((product, position) => ({
      basket_id: basketResult.data.id,
      position,
      product_name: product.name,
      price: product.sale_price,
      mrp: product.regular_price,
      unit: product.unit,
      image_url: null,
      image_bank_id: null,
    }))
  )
  if (itemResult.error) throw new Error(`Create basket items directly: ${itemResult.error.message}`)

  return basketResult.data as { id: string; name: string; store_id: string }
}

export async function selectFirstTemplate(page: Page) {
  await page.goto("/templates")
  await expect(page.getByRole("heading", { name: /^templates$/i })).toBeVisible()
  const firstTemplate = page.getByTestId("template-card").first()
  await expect(firstTemplate).toBeVisible()
  await firstTemplate.click()
  await expect(page.getByTestId("studio-shell")).toBeVisible({ timeout: 20_000 })
}

export function attachConsoleErrorFail(page: Page) {
  const consoleErrors: string[] = []
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text())
  })
  page.on("pageerror", (error) => consoleErrors.push(error.message))
  return {
    assertNoConsoleErrors() {
      expect(consoleErrors, consoleErrors.join("\n")).toEqual([])
    },
  }
}
