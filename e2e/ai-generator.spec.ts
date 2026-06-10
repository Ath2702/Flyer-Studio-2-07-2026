import { expect, test } from "@playwright/test";

import { TemplatesPage } from "./page-objects/templates.page";
import { seedAppStorage } from "./support/storage";

test.describe("AI template generator", () => {
  test("is hidden on the MVP templates page", async ({ page }) => {
    await seedAppStorage(page);
    const templates = new TemplatesPage(page);

    await templates.goto();

    await expect(page.getByText("Generate a new template with AI")).toBeHidden();
    await expect(page.getByText("Powered by Gemini. Hero artwork by Pollinations.")).toBeHidden();
    await expect(templates.cards.first()).toBeVisible();
  });
});
