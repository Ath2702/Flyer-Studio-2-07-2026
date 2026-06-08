import { expect, test } from "@playwright/test";

import { StudioPage } from "./page-objects/studio.page";
import { expectNoHorizontalOverflow } from "./support/responsive";
import { seedAppStorage } from "./support/storage";

test.describe("mobile responsiveness", () => {
  test.skip(({ isMobile }) => !isMobile, "mobile overflow and settings sheet checks run on mobile-like projects");

  test("keeps core app routes within the viewport and opens the settings sheet", async ({ page }) => {
    for (const { path, heading } of [
      { path: "/templates", heading: /templates/i },
      { path: "/inventory", heading: /inventory/i },
      { path: "/library", heading: /your image library/i },
    ]) {
      const routePage = await page.context().newPage();
      await seedAppStorage(routePage, { aiTemplates: true });
      try {
        await routePage.goto(path, { waitUntil: "domcontentloaded" });
        await expect(routePage.getByRole("heading", { name: heading })).toBeVisible();
        await expectNoHorizontalOverflow(routePage);
      } finally {
        await routePage.close();
      }
    }

    await seedAppStorage(page, { aiTemplates: true });
    const studio = new StudioPage(page);
    await studio.goto("e2e-marathi-sale");
    await expectNoHorizontalOverflow(page);
    await studio.openSettingsSheet();
    await expect(page.getByTestId("settings-sheet").filter({ visible: true }).first()).toBeVisible();
  });
});
