import { expect, test } from "@playwright/test";

import { AuthPage } from "./page-objects/auth.page";
import { InventoryPage } from "./page-objects/inventory.page";
import { LibraryPage } from "./page-objects/library.page";
import { TemplatesPage } from "./page-objects/templates.page";
import { clearAppStorage } from "./support/storage";

test.describe("full journey", () => {
  test.setTimeout(90_000);

  test.skip(({ isMobile }) => isMobile, "desktop journey uses the persistent editor side panel");

  test("signs up, imports inventory, uploads an image, edits a flyer, and saves", async ({ page }) => {
    await clearAppStorage(page);
    const auth = new AuthPage(page);
    const inventory = new InventoryPage(page);
    const library = new LibraryPage(page);
    const templates = new TemplatesPage(page);

    await auth.gotoSignup();
    await auth.signup("Journey E2E Mart", "journey@example.com", "password123");
    await page.waitForURL(/\/templates\?welcome=1$/);

    await inventory.gotoImport();
    await inventory.uploadCsv();
    await inventory.confirmImport();
    await expect(inventory.rowByProductId("csv-e2e-rice-5kg-1")).toBeVisible();

    await library.goto();
    await library.uploadImage();
    await expect(library.images).toHaveCount(1);

    await templates.goto();
    await templates.openTemplateByName(/weekend big deals/i);
    await page.getByTestId("hero-headline").click();
    await page.getByLabel(/^Headline$/i).fill("JOURNEY WEEKEND DEALS");
    await expect(page.getByTestId("hero-headline")).toHaveText("JOURNEY WEEKEND DEALS");

    await page.getByRole("button", { name: /^save$/i }).click();
    await expect(page.getByText(/^Saved( locally)?$/i)).toBeVisible();
  });
});
