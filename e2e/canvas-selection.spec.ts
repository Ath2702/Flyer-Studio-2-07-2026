import { expect, test } from "@playwright/test";

import { StudioPage } from "./page-objects/studio.page";
import { seedAppStorage } from "./support/storage";

test.describe("canvas selection", () => {
  test.skip(({ isMobile }) => isMobile, "canvas selection is covered on desktop where hover/edit chrome is available");

  test("selects hero, text, product, grid, and footer zones", async ({ page }) => {
    await seedAppStorage(page);
    const studio = new StudioPage(page);

    await studio.goto();
    await page.getByTestId("zone-hero").click();
    await expect(page.getByTestId("selection-outline").first()).toBeVisible();

    console.log("PAGE CONTENT FOR CANVAS SELECTION:", await page.content());

    await page.getByTestId("hero-headline").click();
    await expect(studio.panel("text")).toBeVisible();

    await studio.selectFirstProduct();
    await expect(studio.panel("products")).toBeVisible();
    await expect(studio.productCard(0).getByTestId("price")).toBeVisible();

    await page.getByTestId("zone-grid").click({ position: { x: 8, y: 8 } });
    await expect(studio.panel("grid")).toBeVisible();

    await page.getByTestId("zone-footer").click();
    await expect(studio.panel("store")).toBeVisible();
  });
});
