import { test, expect } from "@playwright/test";

const LONG_SERIES_DESCRIPTION = [
  "Glenn Radars is a new instructor at the Alzano Imperial Magic Academy who prefers taking naps over teaching.",
  "When his students Sistine Fibel and Rumia Tingel challenge his unorthodox methods, they uncover a deeper conspiracy threatening the academy.",
  "Across ancient ruins, forbidden spells, and relentless duels, Glenn must confront the past he tried to leave behind while protecting the future of his class.",
  "Every lesson reveals another layer of hidden magic, political intrigue, and hard-earned trust between an unlikely mentor and his sharpest pupils.",
].join(" ");

test.describe("Watch Page Read More Description Dialog", () => {
  test("clamped long series description shows Read more, opens full dialog, and closes cleanly", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem("adblock_warning_dismissed", "true");
    });

    // Inject a long series description on the series detail API response
    await page.route("**/api/series/series-e2e-1*", async (route) => {
      const response = await route.fetch();
      const json = await response.json();
      if (json && json.data) {
        json.data.description = LONG_SERIES_DESCRIPTION;
      }
      await route.fulfill({ response, json });
    });

    await page.goto("/watch/series-e2e-1");

    const synopsis = page.getByTestId("hero-synopsis");
    await expect(synopsis).toBeVisible({ timeout: 15000 });

    const readMore = page.getByTestId("hero-read-more");
    await expect(readMore).toBeVisible();
    await readMore.click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText(
      "Akashic Records of Bastard Magic Instructor",
    );
    await expect(dialog).toContainText(LONG_SERIES_DESCRIPTION);

    await page.screenshot({
      path: "artifacts/verify/watch-description-expand/read-more-dialog.png",
    });

    await page.getByRole("button", { name: /close/i }).click();
    await expect(dialog).not.toBeVisible();
    await expect(synopsis).toBeVisible();
  });
});
