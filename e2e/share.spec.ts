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
      Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
      Object.defineProperty(navigator, "canShare", { value: undefined, configurable: true });
      window.open = ((url?: string | URL) => {
        window.localStorage.setItem("e2e:last-opened-url", String(url));
        return null;
      }) as typeof window.open;

      const originalClick = HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click = function() {
        if (this.hasAttribute("download")) return;
        return originalClick.call(this);
      };
    });

    await page.getByTestId("export-whatsapp-share").click();
    await expect.poll(async () => {
      return await page.evaluate(() => window.localStorage.getItem("e2e:last-opened-url"));
    }, { timeout: 10_000 }).toContain("https://wa.me/?text=");

    const opened = await page.evaluate(() => window.localStorage.getItem("e2e:last-opened-url"));
    expect(decodeURIComponent(opened ?? "")).toContain("/studio/e2e-marathi-sale");
  });
});
