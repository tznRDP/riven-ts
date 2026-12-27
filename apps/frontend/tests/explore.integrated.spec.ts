import { journeyFixtures } from "@repo/util-e2e";

import { expect, test } from "#playwright/integrated-fixtures.ts";
import { waitForHydration } from "#playwright/wait-for-hydration.ts";

const { nowPlaying, trendingShows } = journeyFixtures.home;

test.use({ signedInAs: "user" });

test("goes from the day's picks to everything in a theme, and back", async ({
  page,
}) => {
  await page.goto("/explore");

  // Every theme has movies, whichever ones the day has
  const movie = page.getByRole("heading", { level: 3, name: nowPlaying.title });
  const viewAll = page.getByRole("link", { name: /^View All: /u }).first();

  await expect(movie).toBeVisible();

  await waitForHydration(viewAll);
  await viewAll.click();

  const back = page.getByRole("link", { name: "Back to the picks" });

  await expect(back).toBeVisible();
  await expect(page).toHaveURL(/\/explore\?pick=/u);
  await expect(movie).toBeVisible();

  await back.click();

  await expect(page.getByRole("region", { name: "Featured" })).toBeVisible();
  await expect(page).toHaveURL("/explore");
});

test("opens a theme at its top, and goes back to where the picks were", async ({
  page,
}) => {
  const main = page.getByRole("main");
  const viewAll = page.getByRole("link", { name: /^View All: /u }).first();
  // The pages scroll in what's around them, rather than in the window
  const getScrollTop = async () =>
    main.evaluate((element) => element.parentElement?.scrollTop);

  await page.goto("/explore");
  await waitForHydration(viewAll);
  await page.mouse.move(640, 360);
  await page.mouse.wheel(0, 100);
  await expect.poll(getScrollTop).toBe(100);

  // A real click could scroll the page to it first
  await viewAll.dispatchEvent("click");

  await expect(
    page.getByRole("link", { name: "Back to the picks" }),
  ).toBeVisible();
  await expect.poll(getScrollTop).toBe(0);

  await page.goBack();

  await expect(page.getByRole("region", { name: "Featured" })).toBeVisible();
  await expect.poll(getScrollTop).toBe(100);
});

test("only shows TV shows on their tab", async ({ page }) => {
  await page.goto("/explore");

  const shows = page.getByRole("button", { name: "TV Shows" });

  await waitForHydration(shows);
  await shows.click();

  await expect(page).toHaveURL("/explore?type=show");
  await expect(
    page.getByRole("heading", {
      level: 3,
      name: trendingShows.thisWeek.title,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 3, name: nowPlaying.title }),
  ).toBeHidden();
});

test.describe("on a small phone", () => {
  test.use({ hasTouch: true, viewport: { width: 320, height: 640 } });

  test("shows the whole arrows beside its rows", async ({ page }) => {
    await page.goto("/explore");

    for (const name of ["Previous slide", "Next slide"]) {
      const arrow = page.getByRole("button", { name }).first();

      await arrow.scrollIntoViewIfNeeded();
      await expect(arrow).toBeInViewport({ ratio: 1 });
    }
  });
});
