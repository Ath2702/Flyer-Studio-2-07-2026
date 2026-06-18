import { expect, type Page } from "@playwright/test";

export class AuthPage {
  constructor(private readonly page: Page) {}

  async gotoSignup() {
    await this.page.goto("/signup");
    await this.waitForSignupReady();
  }

  async gotoLogin() {
    await this.page.goto("/login");
    await this.waitForLoginReady();
  }

  async signup(storeName: string, email: string, password: string) {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      await this.waitForSignupReady();
      await this.fillField(/store name/i, storeName);
      await this.fillField(/email/i, email);
      await this.fillField(/^password$/i, password);
      if (await this.clickAndWaitForRoute(/create my store/i, /\/templates\?welcome=1$/)) return;
    }
    throw new Error("Signup did not redirect to templates after retries");
  }

  async login(email: string, password: string) {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      await this.waitForLoginReady();
      await this.fillField(/email/i, email);
      await this.fillField(/password/i, password);
      if (await this.clickAndWaitForRoute(/^sign in$/i, /\/templates$/)) return;
    }
    throw new Error("Login did not redirect to templates after retries");
  }

  private async fillField(label: RegExp, value: string) {
    const field = this.page.getByLabel(label);
    await field.fill(value, { force: true });
    await expect(field).toHaveValue(value);
  }

  private async waitForSignupReady() {
    await expect(this.page.getByRole("heading", { name: /create your store/i })).toBeVisible();
    await expect(this.page.getByTestId("signup-form")).toHaveAttribute("data-hydrated", "true");
  }

  private async waitForLoginReady() {
    await expect(this.page.getByRole("heading", { name: /sign in to your store/i })).toBeVisible();
    await expect(this.page.getByTestId("login-form")).toHaveAttribute("data-hydrated", "true");
  }

  private async clickAndWaitForRoute(buttonName: RegExp, target: RegExp) {
    try {
      await this.page.getByRole("button", { name: buttonName }).click();
      await expect(this.page).toHaveURL(target, { timeout: 10_000 });
      return true;
    } catch {
      return false;
    }
  }
}
