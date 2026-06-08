import { expect, test } from "@playwright/test";

import { TemplatesPage } from "./page-objects/templates.page";
import { seedAppStorage } from "./support/storage";

test.describe("templates", () => {
  test("lists built-in templates and filters by search", async ({ page }) => {
    await seedAppStorage(page);
    const templates = new TemplatesPage(page);

    await templates.goto();
    await expect(templates.cards.first()).toBeVisible();
    await expect(templates.cards).toHaveCount(12);

    await page.getByPlaceholder(/search templates/i).fill("festival");
    await expect(page.getByTestId("template-card").filter({ hasText: "Festival Mega Sale" })).toBeVisible();
  });

  test("opens a selected template in the editor", async ({ page }) => {
    await seedAppStorage(page);
    const templates = new TemplatesPage(page);

    await templates.goto();
    await templates.openTemplateBySlugFromList("weekend-big-deals");
    await expect(page).toHaveURL(/\/studio\/weekend-big-deals$/);
    await expect(page.locator("#flyer-canvas")).toBeVisible();
  });
});
