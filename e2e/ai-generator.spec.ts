import { expect, test } from "@playwright/test";

import { TemplatesPage } from "./page-objects/templates.page";
import { readJsonStorage, seedAppStorage } from "./support/storage";
import { AI_TEMPLATES_KEY, fixtureDataUrl } from "./support/test-data";

test.describe("AI template generator", () => {
  test("mocks Gemini and stores the generated template locally", async ({ page }) => {
    await seedAppStorage(page);
    await page.route("**/api/generate-template", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          name: "E2E Diwali Blast",
          slug: "e2e-diwali-blast",
          description: "Mocked AI festival flyer.",
          title: "E2E DIWALI BLAST",
          subtitle: "Bright deals for every aisle.",
          category: "festival",
          tags: ["festival", "e2e"],
          primary_color: "#7c2d12",
          accent_color: "#facc15",
          hero_image_prompt: "diwali lights supermarket sale",
          hero_image_url: fixtureDataUrl("sample-hero.png"),
          product_slots: 6,
          badges: ["new"],
          supportedLanguages: ["en"],
          color_palette: {
            primary: "#7c2d12",
            accent: "#facc15",
          },
          defaultCopy: {
            en: {
              "hero.headline": "E2E DIWALI BLAST",
              "hero.subheadline": "Bright deals for every aisle.",
              "hero.offerDate": "Valid this week",
              "footer.contactLabel": "Contact Us",
              "footer.termsText": "Offers valid while stocks last.",
            },
          },
        }),
      });
    });
    const templates = new TemplatesPage(page);

    await templates.goto();
    await templates.generateAiTemplate("E2E Diwali");

    await expect(page.getByTestId("template-card").filter({ hasText: "E2E Diwali Blast" })).toBeVisible();
    const saved = await readJsonStorage<Array<{ name: string; slug: string }>>(page, AI_TEMPLATES_KEY);
    expect(saved?.[0]).toMatchObject({ name: "E2E Diwali Blast", slug: "e2e-diwali-blast" });
  });
});
