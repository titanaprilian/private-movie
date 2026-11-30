import { test, expect } from "@playwright/test";

test.describe("Watch Floating Corner PiP Mini-Player", () => {
  test("docks to bottom-right on scroll, restores on scroll up without remounting, and persists toggle/unpin across reload", async ({
    page,
  }) => {
    // Pre-dismiss adblock advisory dialog to avoid modal overlay race conditions
    await page.addInitScript(() => {
      window.localStorage.setItem("adblock_warning_dismissed", "true");
    });

    // 1. Authenticate following playback.spec.ts login pattern
    await page.goto("/admin/login");
    await expect(page.getByTestId("admin-login-card")).toBeVisible();
    await page.locator("#admin-email").fill("test@example.com");
    await page.locator("#admin-password").fill("password123");
    await page.getByRole("button", { name: /enter console/i }).click();
    await page.waitForURL((url) => !url.pathname.includes("login"), {
      timeout: 15000,
    });

    // 2. Navigate to home catalog and open a series watch page
    await page.goto("/");
    await expect(page.getByTestId("hero-slider")).toBeVisible({
      timeout: 15000,
    });

    const homePlayButton = page.getByTestId("hero-play");
    await expect(homePlayButton).toBeVisible();
    await homePlayButton.click();

    await page.waitForURL((url) => url.pathname.includes("/watch/"), {
      timeout: 15000,
    });

    const adblockDismiss = page.getByRole("button", {
      name: /continue anyway/i,
    });
    if (await adblockDismiss.isVisible({ timeout: 1000 }).catch(() => false)) {
      await adblockDismiss.click();
    }

    // 3. Launch playback from series overview
    const detailPlayButton = page.getByTestId("hero-play");
    await expect(detailPlayButton).toBeVisible({ timeout: 15000 });
    await detailPlayButton.click();

    const playerContainer = page.getByTestId("watch-player-container");
    const playerFrame = page.getByTestId("watch-player-frame");
    const playerEl = page.getByTestId("watch-player");

    await expect(playerContainer).toBeVisible({ timeout: 15000 });
    await expect(playerFrame).toHaveAttribute("data-docked", "false");
    await expect(playerEl).toBeVisible({ timeout: 15000 });

    const inFlowBox = await playerFrame.boundingBox();
    expect(inFlowBox).not.toBeNull();

    // Capture exact DOM reference of the mounted player element to prove no remount occurs
    await page.evaluate(() => {
      (
        window as unknown as { __watchPlayerNode?: Element | null }
      ).__watchPlayerNode = document.querySelector(
        '[data-testid="watch-player"]',
      );
      document.body.style.minHeight = "2600px";
    });

    // 4. Scroll down -> player docks in bottom-right mini-player
    await page.evaluate(() => window.scrollTo(0, 1200));
    await expect(playerFrame).toHaveAttribute("data-docked", "true");
    await expect(page.getByTestId("watch-player-placeholder")).toBeVisible();
    await expect(page.getByTestId("watch-player-unpin")).toBeVisible();

    const dockedBox = await playerFrame.boundingBox();
    expect(dockedBox).not.toBeNull();
    expect(dockedBox!.width).toBeLessThan(inFlowBox!.width);

    const viewport = page.viewportSize()!;
    expect(dockedBox!.x + dockedBox!.width).toBeGreaterThan(
      viewport.width - 40,
    );
    expect(dockedBox!.y + dockedBox!.height).toBeGreaterThan(
      viewport.height - 40,
    );

    const sameNodeWhenDocked = await page.evaluate(
      () =>
        document.querySelector('[data-testid="watch-player"]') ===
        (window as unknown as { __watchPlayerNode?: Element | null })
          .__watchPlayerNode,
    );
    expect(sameNodeWhenDocked).toBe(true);

    // 5. Scroll back up -> restores full-size in-flow slot without remounting
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(playerFrame).toHaveAttribute("data-docked", "false");
    await expect(
      page.getByTestId("watch-player-placeholder"),
    ).not.toBeVisible();

    const sameNodeWhenUndocked = await page.evaluate(
      () =>
        document.querySelector('[data-testid="watch-player"]') ===
        (window as unknown as { __watchPlayerNode?: Element | null })
          .__watchPlayerNode,
    );
    expect(sameNodeWhenUndocked).toBe(true);

    // 6. Scroll down and click quick-unpin button -> disables & persists across reload
    await page.evaluate(() => window.scrollTo(0, 1200));
    await expect(playerFrame).toHaveAttribute("data-docked", "true");

    await page.getByTestId("watch-player-unpin").click();
    await expect(playerFrame).toHaveAttribute("data-docked", "false");
    await expect(page.getByTestId("float-toggle-button")).toHaveAttribute(
      "aria-pressed",
      "false",
    );

    const persistedDisabled = await page.evaluate(() =>
      window.localStorage.getItem("watch_player_floating"),
    );
    expect(persistedDisabled).toBe("false");

    await page.reload();
    await expect(playerContainer).toBeVisible({ timeout: 15000 });
    await expect(page.getByTestId("float-toggle-button")).toHaveAttribute(
      "aria-pressed",
      "false",
    );

    await page.evaluate(() => {
      document.body.style.minHeight = "2600px";
      window.scrollTo(0, 1200);
    });
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        ),
    );
    await expect(playerFrame).toHaveAttribute("data-docked", "false");

    // 7. Re-enable Float toggle in toolbar -> persists 'true' and re-docks on scroll
    await page.evaluate(() => window.scrollTo(0, 0));
    const floatToggle = page.getByTestId("float-toggle-button");
    await floatToggle.click();
    await expect(floatToggle).toHaveAttribute("aria-pressed", "true");

    const persistedEnabled = await page.evaluate(() =>
      window.localStorage.getItem("watch_player_floating"),
    );
    expect(persistedEnabled).toBe("true");

    await page.evaluate(() => window.scrollTo(0, 1200));
    await expect(playerFrame).toHaveAttribute("data-docked", "true");
  });
});
