import { expect, test } from "../helpers/e2e-fixtures"

const TEMPLATE_SLUG = "grocery-weekend-sale-bonanza"

test.describe("tablet editor touch flows", () => {
  test("[mobile] image scale persists after edit", async ({ page, authenticatedUser }) => {
    void authenticatedUser

    await page.goto(`/studio/${TEMPLATE_SLUG}`)
    await expect(page.getByTestId("studio-shell")).toBeVisible({ timeout: 30_000 })

    const productCard = page.getByTestId("product-card-0")
    await expect(productCard).toBeVisible({ timeout: 30_000 })
    await productCard.tap()
    await page.getByTestId("product-action-edit").tap()

    const imageScale = page.locator('[data-label="Image Scale"]').getByRole("slider")
    await expect(imageScale).toBeVisible()
    await imageScale.focus()
    await page.keyboard.press("ArrowRight")
    await page.keyboard.press("ArrowRight")
    await page.keyboard.press("ArrowRight")
    await page.getByRole("button", { name: "Save Changes" }).tap()

    await expect(page.getByRole("dialog", { name: /edit product/i })).toBeHidden()
    await productCard.tap()
    await page.getByTestId("product-action-edit").tap()

    await expect(page.locator('[data-label="Image Scale"]')).not.toContainText("100%")
  })

  test("[mobile] quick palette color pickers open on tap", async ({ page, authenticatedUser }) => {
    void authenticatedUser

    await page.goto(`/studio/${TEMPLATE_SLUG}`)
    await expect(page.getByTestId("studio-shell")).toBeVisible({ timeout: 30_000 })

    await page.getByTestId("quick-grid-color-toggle").tap()
    await expect(page.locator(".react-colorful")).toBeVisible({ timeout: 3_000 })
    await page.keyboard.press("Escape")

    await page.getByTestId("quick-footer-color-toggle").tap()
    await expect(page.locator(".react-colorful")).toBeVisible({ timeout: 3_000 })
  })
})
