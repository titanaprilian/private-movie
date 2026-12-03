import { expect, type Page } from "@playwright/test";

export const ADMIN_EMAIL = "test@example.com";
export const ADMIN_PASSWORD = "password123";

export async function loginAsAdmin(page: Page): Promise<void> {
  await page.goto("/admin/login");
  await expect(page.getByTestId("admin-login-card")).toBeVisible();

  await page.locator("#admin-email").fill(ADMIN_EMAIL);
  await page.locator("#admin-password").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: /enter console/i }).click();

  await page.waitForURL((url) => !url.pathname.includes("login"), {
    timeout: 15000,
  });
}
