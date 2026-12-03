import { test, expect } from "@playwright/test";
import { loginAsAdmin } from "./helpers/auth";

test.describe("Admin Authentication", () => {
  test("redirects unauthenticated visits to /admin/videos to /admin/login", async ({
    page,
  }) => {
    await page.goto("/admin/videos");

    await page.waitForURL((url) => url.pathname === "/admin/login", {
      timeout: 15000,
    });
    await expect(page.getByTestId("admin-login-card")).toBeVisible();
  });

  test("logs in on /admin/login, redirects to /admin, and guards /admin/login when authenticated", async ({
    page,
  }) => {
    await loginAsAdmin(page);

    await expect(page).toHaveURL(/\/admin\/?$/);
    await expect(page.getByTestId("dashboard-container")).toBeVisible({
      timeout: 15000,
    });

    await page.screenshot({
      path: "artifacts/verify/auth/admin-dashboard.png",
      fullPage: true,
    });

    await page.goto("/admin/login");
    await page.waitForURL((url) => url.pathname === "/admin", {
      timeout: 15000,
    });
    await expect(page.getByTestId("dashboard-container")).toBeVisible({
      timeout: 15000,
    });
  });
});
