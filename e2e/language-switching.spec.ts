import { expect, test } from "@playwright/test";

import { StudioPage } from "./page-objects/studio.page";
import { seedAppStorage } from "./support/storage";

test.describe("language switching", () => {
  test("uses seeded bilingual AI templates for Marathi copy", async ({ page }) => {
    await seedAppStorage(page, { aiTemplates: true });
    const studio = new StudioPage(page);

    await studio.goto("e2e-marathi-sale");
    await expect(page.getByTestId("hero-headline")).toHaveText("E2E MARATHI SALE");

    await studio.setLanguage("mr");
    await expect(page.getByTestId("hero-headline")).toHaveText("ई2ई मराठी ऑफर");
  });
});
