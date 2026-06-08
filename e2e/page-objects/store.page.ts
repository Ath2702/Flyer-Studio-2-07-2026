import { expect, type Page } from "@playwright/test";

export class StorePage {
  constructor(private readonly page: Page) {}

  async goto() {
    await this.page.goto("/store");
    await expect(this.page.getByRole("heading", { name: /store setup/i })).toBeVisible();
  }

  async saveName(name: string) {
    await this.page.getByLabel(/store name/i).fill(name);
    await this.page.getByRole("button", { name: /save store/i }).click();
    await expect(this.page.getByText(/store profile saved/i)).toBeVisible();
  }
}
