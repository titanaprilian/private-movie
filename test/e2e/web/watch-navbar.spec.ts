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
];

const MOCK_SERIES = {
  id: "series-e2e-1",
  title: "Akashic Records of Bastard Magic Instructor",
  description:
    "Glenn Radars is a new instructor at the Alzano Imperial Magic Academy.",
  type: "tv",
  posterUrl: null,
  backdropUrl: null,
  logoUrl: null,
  isFeatured: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  rating: "8.3",
  genres: [{ id: "g-1", name: "Animation", slug: "animation" }],
  seasons: [
    {
      id: "season-e2e-1",
      seriesId: "series-e2e-1",
      title: "Season 1",
      description: null,
      posterUrl: null,
      seasonNumber: 1,
      status: "completed",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      episodes: [
        {
          id: "episode-e2e-1",
          title: "Episode 1: The Disillusioned Bastard",
          order: 1,
          seasonId: "season-e2e-1",
          description: "Glenn Radars begins his lessons.",
          thumbnailUrl: null,
          duration: "24m",
          rating: "8.0",
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
          videoSources: [
            {
              id: "source-e2e-1",
              episodeId: "episode-e2e-1",
              type: "embed",
              url: "about:blank",
              label: "Server A",
              quality: "1080p",
              createdAt: "2026-01-01T00:00:00.000Z",
              updatedAt: "2026-01-01T00:00:00.000Z",
            },
          ],
        },
      ],
    },
  ],
  episodes: [],
};

async function setupWatchRoutes(page: Page) {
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

  await page.route("**/api/series/series-e2e-1*", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ data: MOCK_SERIES }),
    });
  });
}

async function ensureScrollable(page: Page, minHeight?: number) {
  await page.evaluate((targetHeight) => {
    const minNeeded = targetHeight ?? window.innerHeight + 500;
    if (document.documentElement.scrollHeight < minNeeded) {
      document.body.style.minHeight = `${minNeeded}px`;
    }
  }, minHeight);
}

test.describe("Watch Page PublicNavbar Integration", () => {
  test("renders PublicNavbar across Overview and Player modes with hero full-bleed, player clearance, floating dock, and series-tag-pill return", async ({
    page,
  }) => {
    await setupWatchRoutes(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/watch/series-e2e-1");

    // 1. Overview mode: PublicNavbar visible, WatchTopNav absent
    const navbar = page.getByTestId("public-navbar");
    const surface = page.getByTestId("public-navbar-surface");
    await expect(navbar).toBeVisible({ timeout: 15000 });
    await expect(page.getByTestId("watch-top-nav")).toHaveCount(0);
    await expect(surface).toHaveAttribute("data-scrolled", "false");

    const topStyles = await surface.evaluate((el) => {
      const s = getComputedStyle(el);
      return {
        backgroundColor: s.backgroundColor,
        borderRadius: s.borderRadius,
      };
    });
    expect(topStyles.backgroundColor).toBe("rgba(0, 0, 0, 0)");
    expect(topStyles.borderRadius).toBe("0px");

    // 2. Overview mode: SeriesHeroBanner sits full-bleed at y = 0 behind transparent navbar
    const heroBanner = page.getByTestId("series-hero-banner");
    await expect(heroBanner).toBeVisible({ timeout: 15000 });
    const heroBox = await heroBanner.boundingBox();
    expect(heroBox).not.toBeNull();
    expect(heroBox!.y).toBeLessThanOrEqual(1);
    expect(heroBox!.width).toBeGreaterThanOrEqual(1270);

    // 3. Scrolling in Overview mode morphs PublicNavbar into floating pill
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
    expect(pillBox!.width).toBeLessThanOrEqual(1218);
    expect(pillBox!.y).toBeGreaterThanOrEqual(10);

    const leftGap = pillBox!.x;
    const rightGap = 1280 - (pillBox!.x + pillBox!.width);
    expect(Math.abs(leftGap - rightGap)).toBeLessThanOrEqual(4);

    const pillStyles = await surface.evaluate((el) => {
      const s = getComputedStyle(el);
      return {
        backgroundColor: s.backgroundColor,
        borderRadius: s.borderRadius,
      };
    });
    expect(pillStyles.backgroundColor).not.toBe("rgba(0, 0, 0, 0)");
    expect(pillStyles.borderRadius).toBe("28px");

    // Scroll back to top before entering Player mode
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(surface).toHaveAttribute("data-scrolled", "false");

    // 4. Transition to Player mode via Play CTA
    await page.getByTestId("hero-play").click();

    const playerContainer = page.getByTestId("watch-player-container");
    const playerFrame = page.getByTestId("watch-player-frame");
    await expect(playerContainer).toBeVisible({ timeout: 15000 });
    await expect(playerFrame).toHaveAttribute("data-docked", "false");
    await expect(navbar).toBeVisible();
    await expect(page.getByTestId("watch-top-nav")).toHaveCount(0);

    // 5. Player mode: watch-player-frame starts below the fixed navbar (no overlap at y = 0)
    const navbarBox = await navbar.boundingBox();
    const frameBox = await playerFrame.boundingBox();
    expect(navbarBox).not.toBeNull();
    expect(frameBox).not.toBeNull();
    expect(frameBox!.y).toBeGreaterThanOrEqual(
      navbarBox!.y + navbarBox!.height,
    );

    // 6. Scrolling in Player mode docks the floating mini-player cleanly
    await ensureScrollable(page, 2600);
    await page.evaluate(() => window.scrollTo(0, 1200));

    await expect(surface).toHaveAttribute("data-scrolled", "true");
    await expect(playerFrame).toHaveAttribute("data-docked", "true");
    await expect(page.getByTestId("watch-player-placeholder")).toBeVisible();
    await expect(page.getByTestId("watch-player-unpin")).toBeVisible();

    const dockedBox = await playerFrame.boundingBox();
    expect(dockedBox).not.toBeNull();
    expect(dockedBox!.width).toBeLessThan(frameBox!.width);

    // Scroll back up to undock before clicking series-tag-pill
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(playerFrame).toHaveAttribute("data-docked", "false");

    // 7. Clicking series-tag-pill returns to Overview mode
    const seriesTagPill = page.getByTestId("series-tag-pill");
    await expect(seriesTagPill).toBeVisible();
    await seriesTagPill.click();

    await expect(page.getByTestId("series-hero-banner")).toBeVisible({
      timeout: 15000,
    });
    await expect(page.getByTestId("watch-player-container")).toHaveCount(0);
    await expect(navbar).toBeVisible();
    await expect(page.getByTestId("watch-top-nav")).toHaveCount(0);
  });
});
