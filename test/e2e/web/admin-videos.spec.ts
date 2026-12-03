import { test, expect } from "@playwright/test";
import { loginAsAdmin } from "./helpers/auth";

test.describe("Admin Videos", () => {
  test("lists seeded series and displays season and episode details", async ({
    page,
  }) => {
    await loginAsAdmin(page);

    await page.goto("/admin/videos");

    const seriesGrid = page.getByTestId("series-grid");
    await expect(seriesGrid).toBeVisible({ timeout: 15000 });
    await expect(seriesGrid).toContainText(
      "Akashic Records of Bastard Magic Instructor",
      { timeout: 15000 },
    );

    await page.screenshot({
      path: "artifacts/verify/admin-videos/series-list.png",
      fullPage: true,
    });

    const seriesCard = seriesGrid
      .getByTestId("series-card")
      .filter({ hasText: "Akashic Records of Bastard Magic Instructor" });
    await seriesCard
      .getByRole("link", {
        name: /Akashic Records of Bastard Magic Instructor/i,
      })
      .first()
      .click();

    await page.waitForURL(
      (url) => url.pathname === "/admin/videos/series-e2e-1",
      { timeout: 15000 },
    );

    await expect(page.getByText("Season 1").first()).toBeVisible({
      timeout: 15000,
    });
    await expect(
      page.getByText("Episode 1: The Disillusioned Bastard").first(),
    ).toBeVisible({ timeout: 15000 });
  });
});
