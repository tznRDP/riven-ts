import { journeyFixtures } from "@repo/util-e2e";

import { expect, test } from "#playwright/integrated-fixtures.ts";
import { trackSubscriptions } from "#playwright/track-subscriptions.ts";
import { waitForHydration } from "#playwright/wait-for-hydration.ts";

const { movie, show } = journeyFixtures.library;
const { movieRequest } = journeyFixtures;

test.use({ scenario: "e2e-library", signedInAs: "user" });

test("lists the library's items", async ({ page }) => {
  await page.goto("/library");

  for (const { title } of [movie, show]) {
    await expect(
      page.getByRole("main").getByText(title, { exact: true }),
    ).toBeVisible();
  }
});

test("searching narrows down the items", async ({ page }) => {
  await page.goto("/library");

  const search = page
    .getByRole("main")
    .getByRole("textbox", { name: "Search..." });

  // The search only filters once hydrated
  await waitForHydration(search);
  await search.fill(show.title.toLowerCase());

  await expect(
    page.getByRole("main").getByText(show.title, { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("main").getByText(movie.title, { exact: true }),
  ).toBeHidden();
});

test("opens an item's details", async ({ page }) => {
  await page.goto("/library");

  await page.getByRole("main").getByText(movie.title, { exact: true }).click();

  await expect(page).toHaveURL(
    `/details/media/movie/${movie.tmdbId.toString()}`,
  );
  await expect(
    page.getByRole("heading", { level: 1, name: movie.title }),
  ).toBeVisible();
});

test("keeps its filters when coming back from an item", async ({ page }) => {
  await page.goto("/library");

  const main = page.getByRole("main");
  const type = main.getByRole("combobox", { name: "Type" });
  const search = main.getByRole("textbox", { name: "Search..." });

  await waitForHydration(search);
  await type.click();
  await page.getByRole("option", { name: "Movies" }).click();

  await expect(main.getByText(show.title, { exact: true })).toBeHidden();

  await main.getByText(movie.title, { exact: true }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: movie.title }),
  ).toBeVisible();
  await page.goBack();

  await expect(type).toHaveText("Movies");

  await search.fill("nothing like it");

  await expect(main.getByText("No items found")).toBeVisible();
});

test("opens at the top, and goes back to where the last page was", async ({
  page,
}) => {
  const main = page.getByRole("main");
  // The pages scroll in what's around them, rather than in the window
  const getScrollTop = async () =>
    main.evaluate((element) => element.parentElement?.scrollTop);

  await page.goto("/");
  await page.mouse.move(640, 360);
  await page.mouse.wheel(0, 200);
  await expect.poll(getScrollTop).toBe(200);

  await page.getByRole("link", { name: "Library" }).click();

  await expect(main.getByText(movie.title, { exact: true })).toBeVisible();
  await expect.poll(getScrollTop).toBe(0);

  await page.goBack();

  await expect(page).toHaveURL("/");
  await expect.poll(getScrollTop).toBe(200);
});

test.describe("for a manager", () => {
  test.use({ scenario: "e2e-movie-request", signedInAs: "manager" });

  test("shows a movie as it is now after going back from it", async ({
    network,
    page,
  }) => {
    const requestSubscriptions = trackSubscriptions(
      network,
      "OnItemRequestChanged",
    );
    const card = page
      .getByRole("main")
      .getByRole("link", { name: movieRequest.title });
    const confirmAction = async (name: string) => {
      await page.getByRole("button", { name }).click();
      await page.getByRole("alertdialog").getByRole("button", { name }).click();
    };

    await page.goto(`/details/media/movie/${movieRequest.tmdbId.toString()}`);
    await waitForHydration(page.getByRole("button", { name: "Request" }));
    await expect.poll(() => requestSubscriptions.size).toBeGreaterThan(0);
    await confirmAction("Request");

    await expect(page.getByRole("status", { name: "Indexed" })).toBeVisible();

    await page.getByRole("link", { name: "Library" }).click();

    await expect(card.getByTitle("Indexed")).toBeVisible();

    await card.click();
    await confirmAction("Pause");

    await expect(page.getByText("Item paused successfully.")).toBeVisible();

    await page.goBack();

    await expect(card.getByTitle("Paused")).toBeVisible();
  });
});
