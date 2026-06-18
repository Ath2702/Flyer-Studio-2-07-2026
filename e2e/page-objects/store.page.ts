import { expect, type Page } from "@playwright/test";

export class StorePage {
  constructor(private readonly page: Page) {}

  async goto() {
    await this.page.goto("/store");
    await expect(this.page.getByRole("heading", { name: /store settings/i })).toBeVisible();
  }

  async saveName(name: string) {
    const nameField = this.page.getByLabel(/^Store Name$/i);
    await nameField.clear();
    await nameField.fill(name);
    await expect(nameField).toHaveValue(name);
    await this.page.getByRole("button", { name: /save store settings/i }).click();
    await expect(this.page.getByText(/store profile saved/i)).toBeVisible();
  }
}
