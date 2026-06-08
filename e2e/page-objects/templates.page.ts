import { expect, type Page } from "@playwright/test";

export class TemplatesPage {
  constructor(private readonly page: Page) {}

  cards = this.page.getByTestId("template-card");

  async goto() {
    await this.page.goto("/templates");
    await expect(this.page.getByRole("heading", { name: /templates/i })).toBeVisible();
  }

  async openTemplateByName(name: RegExp | string) {
    await this.page.getByRole("link", { name }).first().click();
    await this.page.waitForURL(/\/studio\//);
  }

  async openTemplateBySlugFromList(slug: string) {
    const card = this.page.locator(`[data-testid="template-card"][data-template-slug="${slug}"]`);
    await expect(card).toBeVisible();
    await expect(card).toHaveAttribute("href", `/studio/${slug}`);
    await this.gotoWithRetry(`/studio/${slug}`);
  }

  async openTemplate(slug: string) {
    await this.gotoWithRetry(`/studio/${slug}`);
    await expect(this.page.locator("#flyer-canvas")).toBeVisible();
  }

  async generateAiTemplate(prompt: string) {
    const promptInput = this.page.getByPlaceholder(/diwali mega sale/i);
    await promptInput.click();
    await promptInput.fill("");
    await promptInput.pressSequentially(prompt);
    await expect(promptInput).toHaveValue(prompt);
    await this.page.getByRole("button", { name: /^generate/i }).click();
  }

  private async gotoWithRetry(path: string) {
    let lastError: unknown;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        await this.page.goto(path, { waitUntil: "domcontentloaded" });
        return;
      } catch (error) {
        lastError = error;
        await this.page.waitForLoadState("domcontentloaded", { timeout: 5_000 }).catch(() => undefined);
      }
    }
    throw lastError;
  }
}
