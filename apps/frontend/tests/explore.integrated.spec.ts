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
