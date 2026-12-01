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

test.describe("Mobile Hero Stable VH Stability", () => {
  test("hero-slider locks --stable-vh across scroll and height-only resizes, updates on width change, and has no horizontal overflow", async ({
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
    expect(classAttr).toContain("h-[var(--stable-vh,100svh)]");
    expect(classAttr).not.toContain("100dvh");

    const initialStableVh = await page.evaluate(() =>
      document.documentElement.style.getPropertyValue("--stable-vh"),
    );
    expect(initialStableVh).toBe("844px");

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

    // Simulate WKWebView bottom toolbar collapse (height-only resize)
    await page.setViewportSize({ width: 390, height: 920 });
    await page.waitForTimeout(150);

    const afterHeightResizeStableVh = await page.evaluate(() =>
      document.documentElement.style.getPropertyValue("--stable-vh"),
    );
    expect(afterHeightResizeStableVh).toBe("844px");

    const afterHeightResizeBox = await heroSlider.boundingBox();
    expect(afterHeightResizeBox).not.toBeNull();
    expect(afterHeightResizeBox!.height).toBe(initialBox!.height);

    // Width-changing resize updates --stable-vh
    await page.setViewportSize({ width: 430, height: 920 });
    await page.waitForTimeout(150);

    const afterWidthResizeStableVh = await page.evaluate(() =>
      document.documentElement.style.getPropertyValue("--stable-vh"),
    );
    expect(afterWidthResizeStableVh).toBe("920px");

    const hasHorizontalOverflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth,
    );
    expect(hasHorizontalOverflow).toBe(false);
  });
});
