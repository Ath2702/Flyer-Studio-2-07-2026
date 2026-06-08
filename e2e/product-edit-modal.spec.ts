import { expect, test } from "@playwright/test";

import { StudioPage } from "./page-objects/studio.page";
import { seedAppStorage } from "./support/storage";

test.describe("product edit modal", () => {
  test.skip(({ isMobile }) => isMobile, "hover-only product actions are desktop interactions");

  test("opens from a product card and saves product overrides", async ({ page }) => {
    await seedAppStorage(page);
    const studio = new StudioPage(page);

    await studio.goto();
    await studio.productCard(0).hover();
    await page.getByTestId("product-action-edit").first().click();

    const dialog = page.getByTestId("edit-product-dialog");
    await expect(dialog).toBeVisible();
    await dialog.getByRole("textbox", { name: /^Product Name$/i }).fill("E2E Edited Rice");
    await page.getByRole("button", { name: /save changes/i }).click();

    await expect(dialog).toBeHidden();
    await expect(studio.productCard(0).getByTestId("product-name")).toContainText("E2E Edited Rice");
  });
});
