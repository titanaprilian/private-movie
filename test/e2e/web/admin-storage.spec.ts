import { test, expect } from "@playwright/test";
import { loginAsAdmin } from "./helpers/auth";

test.describe("Admin Storage", () => {
  test("renders storage overview header and provider state", async ({
    page,
  }) => {
    await loginAsAdmin(page);

    await page.goto("/admin/storage");

    await expect(page.getByTestId("storage-page-header")).toBeVisible({
      timeout: 15000,
    });

    const storageTabs = page.getByTestId("storage-overview-tabs");
    const seriesTable = page.getByTestId("series-table-container");
    const emptyState = page.getByTestId("minio-empty-state-hero");

    await expect(
      storageTabs.or(seriesTable).or(emptyState).first(),
    ).toBeVisible({ timeout: 15000 });

    await page.screenshot({
      path: "artifacts/verify/admin-storage/overview.png",
      fullPage: true,
    });
  });
});
