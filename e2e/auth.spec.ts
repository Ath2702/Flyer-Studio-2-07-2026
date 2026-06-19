import { expect, test } from "@playwright/test";

import { AuthPage } from "./page-objects/auth.page";
import { clearAppStorage, readJsonStorage } from "./support/storage";
import { STORE_PROFILE_KEY } from "./support/test-data";

test.describe("auth", () => {
  test("signup persists the submitted store profile", async ({ page }) => {
    await clearAppStorage(page);
    const auth = new AuthPage(page);

    await auth.gotoSignup();
    await auth.signup("Signup E2E Mart", "owner@example.com", "password123");

    await expect(page).toHaveURL(/\/templates\?welcome=1$/);
    const stored = await readJsonStorage<{ name: string; email: string }>(page, STORE_PROFILE_KEY);

    expect(stored?.name).toBe("Signup E2E Mart");
    expect(stored?.email).toBe("owner@example.com");
  });

  test("login validates input and redirects to templates", async ({ page }) => {
    await clearAppStorage(page);
    const auth = new AuthPage(page);

    await auth.gotoLogin();
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.getByText(/enter a valid email/i)).toBeVisible();

    await auth.login("owner@example.com", "password123");
    await expect(page).toHaveURL(/\/templates$/);
  });
});
