import { expect, test } from "@playwright/test";

import { StudioPage } from "./page-objects/studio.page";
import { expectNoHorizontalOverflow } from "./support/responsive";
import { seedAppStorage } from "./support/storage";

test.describe("mobile responsiveness", () => {
  test.skip(({ isMobile }) => !isMobile, "mobile overflow and settings sheet checks run on mobile-like projects");

  test("keeps core app routes within the viewport and opens the settings sheet", async ({ page }) => {
    await seedAppStorage(page, { aiTemplates: true });

    for (const path of ["/templates", "/inventory", "/library"]) {
      await page.goto(path);
      await expectNoHorizontalOverflow(page);
    }

    const studio = new StudioPage(page);
    await studio.goto("e2e-marathi-sale");
    await expectNoHorizontalOverflow(page);
    await studio.openSettingsSheet();
    await expect(page.getByTestId("settings-sheet").filter({ visible: true }).first()).toBeVisible();
  });
});
