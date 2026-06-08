import { expect, test } from "@playwright/test";

import { StudioPage } from "./page-objects/studio.page";
import { seedAppStorage } from "./support/storage";

test.describe("WhatsApp share", () => {
  test.skip(({ isMobile }) => isMobile, "desktop export panel share action is covered separately from mobile sheet");

  test("opens a deterministic wa.me URL from the export panel", async ({ page }) => {
    await seedAppStorage(page, { aiTemplates: true });
    const studio = new StudioPage(page);

    await studio.goto("e2e-marathi-sale");
    await studio.openTool("export");
    await page.evaluate(() => {
      window.open = ((url?: string | URL) => {
        window.localStorage.setItem("e2e:last-opened-url", String(url));
        return null;
      }) as typeof window.open;
    });

    await page.getByTestId("export-whatsapp-share").click();
    const opened = await page.evaluate(() => window.localStorage.getItem("e2e:last-opened-url"));

    expect(opened).toContain("https://wa.me/?text=");
    expect(decodeURIComponent(opened ?? "")).toContain("/studio/e2e-marathi-sale");
  });
});
