import { expect, type Page } from "@playwright/test";

export class TemplatesPage {
  constructor(private readonly page: Page) {}

  cards = this.page.getByTestId("template-card");

  async goto() {
    await this.page.goto("/templates");
    await expect(this.page.getByRole("heading", { name: /choose a flyer template/i })).toBeVisible();
  }

  async openTemplateByName(name: RegExp | string) {
    await this.page.getByRole("link", { name }).first().click();
    await this.page.waitForURL(/\/studio\//);
  }

  async openTemplate(slug: string) {
    await this.page.goto(`/studio/${slug}`);
    await expect(this.page.locator("#flyer-canvas")).toBeVisible();
  }

  async generateAiTemplate(prompt: string) {
    await this.page.getByRole("button", { name: /ai generator/i }).click();
    await this.page.getByLabel(/prompt/i).fill(prompt);
    await this.page.getByRole("button", { name: /^generate/i }).click();
  }
}
