import { test, expect, type Page } from "@playwright/test";

const MOCK_GENRES = [
  {
    id: "g-1",
    name: "Animation",
    slug: "animation",
    isBigGenre: true,
    displayOrder: 1,
  },
  {
    id: "g-2",
    name: "Korean Drama",
    slug: "korean-drama",
    isBigGenre: true,
    displayOrder: 2,
  },
  {
    id: "g-3",
    name: "Chinese Drama",
    slug: "chinese-drama",
    isBigGenre: true,
    displayOrder: 3,
  },
  {
    id: "g-4",
    name: "Thai Drama",
    slug: "thai-drama",
    isBigGenre: true,
    displayOrder: 4,
  },
  {
    id: "g-5",
    name: "Japanese Drama",
    slug: "japanese-drama",
    isBigGenre: true,
    displayOrder: 5,
  },
  {
    id: "g-6",
    name: "Western Series",
    slug: "western-series",
    isBigGenre: true,
    displayOrder: 6,
  },
];

async function setupCatalogRoutes(page: Page) {
  await page.addInitScript(() => {
    window.localStorage.setItem("adblock_warning_dismissed", "true");
  });

  await page.route("**/api/genres*", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ data: MOCK_GENRES }),
    });
  });

  await page.route("**/api/series/home-feed*", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ data: { hero: null, rows: [] } }),
    });
  });

  await page.route("**/api/series?*", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: { series: [], meta: { total: 0, page: 1, limit: 10 } },
      }),
    });
  });
}

async function ensureScrollable(page: Page) {
  await page.evaluate(() => {
    const minNeeded = window.innerHeight + 500;
    if (document.documentElement.scrollHeight < minNeeded) {
      document.body.style.minHeight = `${minNeeded}px`;
    }
  });
}

test.describe("PublicNavbar Scroll Pill", () => {
  test("morphs into centered floating pill on desktop scroll and keeps search aligned", async ({
    page,
  }) => {
    await setupCatalogRoutes(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");

    const surface = page.getByTestId("public-navbar-surface");
    await expect(surface).toBeVisible({ timeout: 15000 });
    await expect(surface).toHaveAttribute("data-scrolled", "false");

    const topBox = await surface.boundingBox();
    expect(topBox).not.toBeNull();
    expect(topBox!.width).toBeGreaterThanOrEqual(1270);

    const topStyles = await surface.evaluate((el) => {
      const s = getComputedStyle(el);
      return {
        backgroundColor: s.backgroundColor,
        borderRadius: s.borderRadius,
      };
    });
    expect(topStyles.backgroundColor).toBe("rgba(0, 0, 0, 0)");
    expect(topStyles.borderRadius).toBe("0px");

    const hero = page
      .locator('[data-testid="hero-empty"], [data-testid="hero-slider"]')
      .first();
    await expect(hero).toBeVisible();
    const heroBox = await hero.boundingBox();
    expect(heroBox).not.toBeNull();
    expect(heroBox!.y).toBeLessThanOrEqual(1);

    await ensureScrollable(page);
    await page.evaluate(() => window.scrollTo(0, 140));

    await expect(surface).toHaveAttribute("data-scrolled", "true");
    await expect
      .poll(async () => (await surface.boundingBox())?.width ?? 9999, {
        timeout: 2000,
      })
      .toBeLessThanOrEqual(1218);
    await page.waitForTimeout(550);

    const pillBox = await surface.boundingBox();
    expect(pillBox).not.toBeNull();
    // 1280px viewport with md:px-8 (32px each side) -> 1216px pill width (< 1280px max-w-7xl)
    expect(pillBox!.width).toBeLessThanOrEqual(1218);
    expect(pillBox!.y).toBeGreaterThanOrEqual(10);

    const leftGap = pillBox!.x;
    const rightGap = 1280 - (pillBox!.x + pillBox!.width);
    expect(Math.abs(leftGap - rightGap)).toBeLessThanOrEqual(4);

    const pillStyles = await surface.evaluate((el) => {
      const s = getComputedStyle(el);
      const w = el.parentElement ? getComputedStyle(el.parentElement) : null;
      return {
        backgroundColor: s.backgroundColor,
        backdropFilter:
          s.backdropFilter ||
          (s as unknown as { webkitBackdropFilter?: string })
            .webkitBackdropFilter ||
          "",
        borderRadius: s.borderRadius,
        transitionProperty: s.transitionProperty,
        transitionDuration: s.transitionDuration,
        wrapperTransitionProperty: w?.transitionProperty ?? "",
        wrapperTransitionDuration: w?.transitionDuration ?? "",
      };
    });
    expect(pillStyles.backgroundColor).not.toBe("rgba(0, 0, 0, 0)");
    expect(pillStyles.backdropFilter).toContain("blur");
    expect(pillStyles.borderRadius).toBe("28px");
    expect(pillStyles.transitionProperty).toContain("max-width");
    expect(pillStyles.transitionProperty).toContain("border-radius");
    expect(pillStyles.transitionDuration).toContain("0.5s");
    expect(pillStyles.wrapperTransitionProperty).toContain("padding");
    expect(pillStyles.wrapperTransitionDuration).toContain("0.5s");

    // Search popover aligns within the pill's horizontal bounds
    await page.getByTestId("search-toggle").click();
    const searchPopover = page.getByTestId("search-popover");
    await expect(searchPopover).toBeVisible();
    const searchBox = await searchPopover.boundingBox();
    expect(searchBox).not.toBeNull();
    expect(searchBox!.x).toBeGreaterThanOrEqual(pillBox!.x - 2);
    expect(searchBox!.x + searchBox!.width).toBeLessThanOrEqual(
      pillBox!.x + pillBox!.width + 2,
    );

    // Scrolling back to top exits pill mode
    await page.getByTestId("search-toggle").click();
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(surface).toHaveAttribute("data-scrolled", "false");
  });

  test("collapses overflow bigGenres into More popover on tablet (768px)", async ({
    page,
  }) => {
    await setupCatalogRoutes(page);
    await page.setViewportSize({ width: 768, height: 900 });
    await page.goto("/");

    const surface = page.getByTestId("public-navbar-surface");
    await expect(surface).toBeVisible({ timeout: 15000 });
    await ensureScrollable(page);
    await page.evaluate(() => window.scrollTo(0, 140));
    await expect(surface).toHaveAttribute("data-scrolled", "true");

    const moreTrigger = page.getByTestId("nav-more-trigger");
    await expect(moreTrigger).toBeVisible();
    await moreTrigger.click();

    const morePopover = page.getByTestId("nav-more-popover");
    await expect(morePopover).toBeVisible();
    await expect(
      morePopover.getByRole("link", { name: "Thai Drama" }),
    ).toBeVisible();

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasOverflow).toBe(false);
  });

  test("keeps mobile (390px) pill margins, non-overlapping controls, search, and drawer working", async ({
    page,
  }) => {
    await setupCatalogRoutes(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");

    const surface = page.getByTestId("public-navbar-surface");
    await expect(surface).toBeVisible({ timeout: 15000 });
    await ensureScrollable(page);
    await page.evaluate(() => window.scrollTo(0, 140));
    await expect(surface).toHaveAttribute("data-scrolled", "true");
    await page.waitForTimeout(550);

    const pillBox = await surface.boundingBox();
    expect(pillBox).not.toBeNull();
    expect(pillBox!.x).toBeGreaterThanOrEqual(8);
    expect(390 - (pillBox!.x + pillBox!.width)).toBeGreaterThanOrEqual(8);

    const searchBox = await page.getByTestId("search-toggle").boundingBox();
    const menuBox = await page.getByTestId("mobile-menu-button").boundingBox();
    expect(searchBox).not.toBeNull();
    expect(menuBox).not.toBeNull();
    expect(searchBox!.x + searchBox!.width).toBeLessThanOrEqual(menuBox!.x);

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasOverflow).toBe(false);

    // Search and mobile drawer work while scrolled
    await page.getByTestId("search-toggle").click();
    await expect(page.getByTestId("search-popover")).toBeVisible();
    await page.getByTestId("search-toggle").click();

    await page.getByTestId("mobile-menu-button").click();
    await expect(page.getByTestId("mobile-drawer")).toBeVisible();
    await page.getByTestId("mobile-drawer-close").click();
    await expect(page.getByTestId("mobile-drawer")).toBeHidden();
  });
});
