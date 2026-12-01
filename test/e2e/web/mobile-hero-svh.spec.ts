import { test, expect } from "@playwright/test";

const MOCK_HERO = {
  id: "hero-series-1",
  title: "Test Mobile Hero Series",
  slug: "test-mobile-hero-series",
  synopsis: "Testing stable svh hero height on mobile scroll.",
  posterUrl: "https://example.com/poster.jpg",
  bannerUrl: "https://example.com/banner.jpg",
  logoUrl: null,
  status: "completed",
  releaseYear: 2025,
  rating: 8.5,
  genres: [{ id: "g-1", name: "Action", slug: "action" }],
};

test.describe("Mobile Hero SVH Stability", () => {
  test("hero-slider uses 100svh, keeps constant height on scroll, and has no horizontal overflow", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem("adblock_warning_dismissed", "true");
    });

    await page.route("**/api/genres*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: [] }),
      });
    });

    await page.route("**/api/series/home-feed*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: {
            hero: MOCK_HERO,
            heroes: [MOCK_HERO],
            rows: [],
          },
        }),
      });
    });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");

    const heroSlider = page.getByTestId("hero-slider");
    await expect(heroSlider).toBeVisible({ timeout: 15000 });

    const classAttr = await heroSlider.getAttribute("class");
    expect(classAttr).toContain("h-[100svh]");
    expect(classAttr).not.toContain("100dvh");

    const initialBox = await heroSlider.boundingBox();
    expect(initialBox).not.toBeNull();
    expect(initialBox!.height).toBeGreaterThan(0);

    await page.evaluate(() => {
      const minNeeded = window.innerHeight + 500;
      if (document.documentElement.scrollHeight < minNeeded) {
        document.body.style.minHeight = `${minNeeded}px`;
      }
      window.scrollTo(0, 300);
    });
    await page.waitForTimeout(150);

    const scrolledBox = await heroSlider.boundingBox();
    expect(scrolledBox).not.toBeNull();
    expect(scrolledBox!.height).toBe(initialBox!.height);

    const hasHorizontalOverflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth,
    );
    expect(hasHorizontalOverflow).toBe(false);
  });
});
