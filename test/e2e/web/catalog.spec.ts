import { test, expect } from "@playwright/test";

test.describe("Catalog Browsing", () => {
  test("home hero slider renders featured series and genre navigation filters catalog", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem("adblock_warning_dismissed", "true");
    });

    await page.goto("/");

    const heroSlider = page.getByTestId("hero-slider");
    await expect(heroSlider).toBeVisible({ timeout: 15000 });
    await expect(
      heroSlider
        .getByTestId("hero-title-text")
        .filter({ hasText: "Akashic Records of Bastard Magic Instructor" })
        .or(
          heroSlider.getByAltText(
            /Akashic Records of Bastard Magic Instructor/i,
          ),
        ),
    ).toBeVisible({ timeout: 15000 });

    await page.screenshot({
      path: "artifacts/verify/catalog/home-feed.png",
      fullPage: true,
    });

    const desktopNav = page.getByTestId("desktop-nav");
    await expect(desktopNav).toBeVisible();

    const actionGenreLink = desktopNav.getByRole("link", { name: /^Action$/i });
    await expect(actionGenreLink).toBeVisible();
    await actionGenreLink.click();

    await page.waitForURL((url) => url.pathname === "/genres/action", {
      timeout: 15000,
    });

    const seriesCard = page
      .getByTestId("series-card")
      .filter({ hasText: /Akashic Records/i })
      .first();
    await expect(seriesCard).toBeVisible({ timeout: 15000 });
  });
});
