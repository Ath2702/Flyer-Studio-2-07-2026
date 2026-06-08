import { expect, test } from "@playwright/test";

import { StudioPage } from "./page-objects/studio.page";
import { expectPdfDownload, expectPngDownload } from "./support/downloads";
import { seedAppStorage } from "./support/storage";

test.describe("exports", () => {
  test.skip(({ isMobile }) => isMobile, "download validation runs on desktop projects");

  test("downloads PNG and PDF exports with valid signatures", async ({ page }) => {
    test.slow();
    await seedAppStorage(page, { aiTemplates: true });
    const studio = new StudioPage(page);

    await studio.goto("e2e-marathi-sale");
    await studio.openTool("export");

    await expectPngDownload(page, () => page.getByTestId("export-whatsapp-png").click());
    await expectPdfDownload(page, () => page.getByTestId("export-print-pdf").click());
  });

  test("hides selection chrome while export-rendering is active", async ({ page }) => {
    await seedAppStorage(page, { aiTemplates: true });
    const studio = new StudioPage(page);

    await studio.goto("e2e-marathi-sale");
    await studio.selectFirstProduct();
    await expect(page.getByTestId("product-action-edit").first()).toBeVisible();

    await studio.expectExportChromeHidden();
  });
});
