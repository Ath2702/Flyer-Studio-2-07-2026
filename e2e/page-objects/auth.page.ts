import { expect, type Page } from "@playwright/test";

export class AuthPage {
  constructor(private readonly page: Page) {}

  async gotoSignup() {
    await this.page.goto("/signup");
    await expect(this.page.getByRole("heading", { name: /create your store/i })).toBeVisible();
  }

  async gotoLogin() {
    await this.page.goto("/login");
    await expect(this.page.getByRole("heading", { name: /sign in to your store/i })).toBeVisible();
  }

  async signup(storeName: string, email: string, password: string) {
    await this.page.getByLabel(/store name/i).fill(storeName);
    await this.page.getByLabel(/email/i).fill(email);
    await this.page.getByLabel(/^password$/i).fill(password);
    await this.page.getByRole("button", { name: /create my store/i }).click();
  }

  async login(email: string, password: string) {
    await this.page.getByLabel(/email/i).fill(email);
    await this.page.getByLabel(/password/i).fill(password);
    await this.page.getByRole("button", { name: /sign in/i }).click();
  }
}
