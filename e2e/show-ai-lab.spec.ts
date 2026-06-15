import fs from "node:fs/promises";
import path from "node:path";

import { expect, test } from "@playwright/test";

import { seedAppStorage } from "./support/storage";

const ARTIFACT_DIR = path.join(process.cwd(), "artifacts", "ai-hero-category-language-lock");

// Visual smoke check: the AI Lab page shows the new category-lock chips, the
// helper text, and the English/Marathi language picker.
test("AI Lab shows category lock chips + helper", async ({ page }) => {
  await seedAppStorage(page, { store: true, inventory: true, library: true });
  await page.goto("/ai-lab");

  await expect(page.getByTestId("ai-lab-category-lock")).toBeVisible();
  await expect(page.getByTestId("ai-lab-category-DAILY_STAPLES")).toBeVisible();
  await expect(page.getByTestId("ai-lab-hero-helper")).toContainText("AI creates the hero background");

  // Lock to Daily Staples so the screenshot shows an active chip.
  await page.getByTestId("ai-lab-category-DAILY_STAPLES").click();

  await fs.mkdir(ARTIFACT_DIR, { recursive: true });
  await page.screenshot({ path: path.join(ARTIFACT_DIR, "ai-lab-category-lock.png"), fullPage: true });
});
