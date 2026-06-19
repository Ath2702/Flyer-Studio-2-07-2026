import { expect, test } from "@playwright/test";

import { TemplatesPage } from "./page-objects/templates.page";
import { seedAppStorage } from "./support/storage";

test.describe("templates", () => {
  test("lists templates and filters by offer, product category, and search", async ({ page }) => {
    await seedAppStorage(page);
    const templates = new TemplatesPage(page);

    await templates.goto();
    await expect(templates.cards.first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Weekend" })).toBeVisible();
    await expect(page.getByRole("button", { name: /product category/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /more filters/i })).toBeVisible();

    await page.getByRole("button", { name: "Weekend" }).click();
    await expect(page.getByTestId("template-card").filter({ hasText: "Weekend" }).first()).toBeVisible();

    await page.getByRole("button", { name: "All", exact: true }).click();
    await page.getByRole("button", { name: /product category/i }).click();
    await page.getByRole("menuitem", { name: "Oil & Ghee" }).click();
    await expect(page.getByTestId("template-card").filter({ hasText: /oil|ghee/i }).first()).toBeVisible();

    await page.getByRole("button", { name: "Oil & Ghee", exact: true }).click();
    await page.getByRole("menuitem", { name: "All Products" }).click();
    await page.getByRole("button", { name: /more filters/i }).click();
    await page.getByRole("menuitemcheckbox", { name: "New" }).click();
    await expect(page.getByText("Active:")).toBeVisible();
    await expect(page.getByRole("button", { name: /New/i })).toBeVisible();

    await page.getByPlaceholder(/search templates/i).fill("weekend");
    await expect(page.getByTestId("template-card").filter({ hasText: "Weekend Big Deals" })).toBeVisible();
  });

  test("opens a selected template in the editor", async ({ page }) => {
    await seedAppStorage(page);
    const templates = new TemplatesPage(page);

    await templates.goto();
    await templates.openTemplateBySlugFromList("weekend-big-deals");
    await expect(page).toHaveURL(/\/studio\/weekend-big-deals$/);
    await expect(page.locator("#flyer-canvas")).toBeVisible({ timeout: 30_000 });
  });
});
