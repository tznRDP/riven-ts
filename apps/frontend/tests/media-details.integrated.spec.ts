import { journeyFixtures } from "@repo/util-e2e";

import { http } from "msw/http";

import { expect, test } from "#playwright/integrated-fixtures.ts";
import { trackSubscriptions } from "#playwright/track-subscriptions.ts";
import { waitForHydration } from "#playwright/wait-for-hydration.ts";

import type { AnyHandler } from "msw";

const { unrequestedMovie, unrequestedShow, season, episode } =
  journeyFixtures.mediaDetails;
const { movieRequest } = journeyFixtures;

test.use({ signedInAs: "user" });

/**
 * Holds the page's refreshes (its RSC requests to the Next.js server) while it's held,
 * so only a subscription can change what the page shows.
 *
 * @returns Functions that start and stop holding the refreshes
 */
const holdPageRefreshes = (network: {
  use: (...handlers: AnyHandler[]) => void;
}) => {
  let refreshes: PromiseWithResolvers<void> | undefined = undefined;

  network.use(
    http.get("*", async ({ request }) => {
      if (
        refreshes &&
        (request.headers.get("rsc") === "1" ||
          new URL(request.url).searchParams.has("_rsc"))
      ) {
        await refreshes.promise;
      }

      // Lets the request through, to the next handler or the Next.js server
      return undefined;
    }),
  );

  return {
    hold() {
      refreshes = Promise.withResolvers();
    },
    release() {
      refreshes?.resolve();
      refreshes = undefined;
    },
  };
};

test.describe("an unrequested movie", () => {
  test("shows the movie's details", async ({ page }) => {
    await page.goto(
      `/details/media/movie/${unrequestedMovie.tmdbId.toString()}`,
    );

    const main = page.getByRole("main");

    await expect(
      main.getByRole("heading", { level: 1, name: unrequestedMovie.title }),
    ).toBeVisible();
    await expect(main.getByText(unrequestedMovie.overview)).toBeVisible();
    await expect(
      main.getByRole("heading", { name: unrequestedMovie.cast[0].name }),
    ).toBeVisible();
    await expect(
      main.getByRole("heading", {
        name: unrequestedMovie.recommendation.title,
      }),
    ).toBeVisible();
    await expect(
      main.getByRole("heading", { name: unrequestedMovie.similar.title }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Request" })).toBeVisible();
  });

  test("leads from one of its genres to the movies in it", async ({ page }) => {
    await page.goto(
      `/details/media/movie/${unrequestedMovie.tmdbId.toString()}`,
    );
    await page.getByRole("link", { name: "Thriller" }).click();

    await expect(page).toHaveURL("/lists/genres/movies/53");
    await expect(
      page.getByRole("heading", { level: 1, name: "Thriller Movies" }),
    ).toBeVisible();
  });
});

test.describe("an unrequested show", () => {
  test("opens a season on the show's page, then an episode", async ({
    page,
  }) => {
    const showPath = `/details/media/show/${unrequestedShow.tvdbId.toString()}`;
    const showTitle = `${unrequestedShow.title} (${unrequestedShow.year.toString()}) - Riven`;

    await page.goto(showPath);
    await expect(page).toHaveTitle(showTitle);

    for (const { name } of unrequestedShow.cast) {
      await expect(
        page.getByRole("main").getByRole("heading", { name }),
      ).toBeVisible();
    }

    await page.getByRole("link", { name: season.title }).click();

    await expect(page).toHaveURL(
      `${showPath}/seasons/${season.number.toString()}`,
    );
    await expect(
      page.getByRole("heading", { level: 2, name: season.title }),
    ).toBeVisible();

    await page.getByRole("link", { name: episode.title }).click();

    await expect(page).toHaveURL(
      `${showPath}/seasons/${season.number.toString()}/episodes/${episode.number.toString()}`,
    );

    const guestStar = page.getByRole("link", {
      name: episode.guestStars[0].name,
    });

    await expect(guestStar).toBeVisible();
    await expect(page).toHaveTitle(showTitle);

    // The address has the same open for anyone it's shared with
    await page.reload();

    await expect(guestStar).toBeVisible();
    await expect(page).toHaveTitle(showTitle);
    await expect(
      page.getByRole("heading", { level: 1, name: unrequestedShow.title }),
    ).toBeVisible();
  });

  test("scrolls to the season in its address, but not when going back to the show", async ({
    page,
  }) => {
    const main = page.getByRole("main");
    const heading = page.getByRole("heading", { level: 2, name: season.title });
    // The pages scroll in what's around them, rather than in the window
    const getScrollTop = async () =>
      main.evaluate((element) => element.parentElement?.scrollTop);

    // It jumps to the season then, rather than being on its way for a while
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(
      `/details/media/show/${unrequestedShow.tvdbId.toString()}/seasons/${season.number.toString()}`,
    );

    await expect(heading).toBeInViewport();
    await expect.poll(getScrollTop).toBeGreaterThan(100);

    await page.mouse.move(640, 360);
    await page.mouse.wheel(0, -5000);
    await expect.poll(getScrollTop).toBe(0);
    await page.mouse.wheel(0, 50);
    await expect.poll(getScrollTop).toBe(50);

    await page.getByRole("link", { name: "Library" }).click();
    await expect(heading).toBeHidden();
    await page.goBack();
    await expect(heading).toBeVisible();

    // It would be on its way there by the time the page has been drawn twice
    await page.evaluate(
      async () =>
        new Promise((resolve) => {
          requestAnimationFrame(() => {
            requestAnimationFrame(resolve);
          });
        }),
    );

    expect(await getScrollTop()).toBe(50);
  });

  test("opens the show's next episode from its details", async ({ page }) => {
    const showPath = `/details/media/show/${unrequestedShow.tvdbId.toString()}`;

    await page.goto(showPath);
    await page.getByRole("link", { name: /^S01E07/u }).click();

    await expect(page).toHaveURL(
      `${showPath}/seasons/${season.number.toString()}/episodes/${episode.number.toString()}`,
    );
    await expect(
      page.getByRole("link", { name: episode.guestStars[0].name }),
    ).toBeVisible();
  });
});

test.describe("a requested movie", () => {
  test.use({ scenario: "e2e-movie-request" });

  test("requesting the movie shows its state as it changes", async ({
    network,
    page,
    riven,
  }) => {
    const requestSubscriptions = trackSubscriptions(
      network,
      "OnItemRequestChanged",
    );
    const stateSubscriptions = trackSubscriptions(
      network,
      "OnMediaItemStateChanged",
    );
    const pageRefreshes = holdPageRefreshes(network);

    await page.goto(`/details/media/movie/${movieRequest.tmdbId.toString()}`);

    const requestButton = page.getByRole("button", { name: "Request" });

    await waitForHydration(requestButton);

    // The page refreshes to show the badge once Riven indexes the movie, which it learns of from this subscription
    await expect
      .poll(() => requestSubscriptions.size, {
        message: "Wait for the page to subscribe to the movie's request",
      })
      .toBeGreaterThan(0);

    await requestButton.click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Request" })
      .click();

    await expect(page.getByText(/request successful/iu)).toBeVisible();

    // The scenario holds the scrape, so the movie stays indexed until the gate is released
    await expect(page.getByRole("status", { name: "Indexed" })).toBeVisible();
    await expect
      .poll(() => stateSubscriptions.size, {
        message: "Wait for the badge to subscribe to the movie's state",
      })
      .toBeGreaterThan(0);

    // Scraping also refreshes the page, as Riven moves the item request from completed (once indexed) to processing.
    // Holding the refresh means only the badge's subscription can show the change.
    pageRefreshes.hold();

    try {
      await riven.control.releaseGate(movieRequest.scrapeGateKey);

      // The scenario holds the download, so the movie stays scraped until the gate is released
      await expect(page.getByRole("status", { name: "Scraped" })).toBeVisible();
    } finally {
      pageRefreshes.release();
    }

    await riven.control.releaseGate(movieRequest.downloadGateKey);

    await expect(page.getByRole("status", { name: "Completed" })).toBeVisible();
  });

  test.describe("for a manager", () => {
    test.use({ signedInAs: "manager" });

    test("pausing the movie has Riven leave it alone, until it's resumed", async ({
      network,
      page,
      riven,
    }) => {
      const requestSubscriptions = trackSubscriptions(
        network,
        "OnItemRequestChanged",
      );
      const confirmAction = async (name: string) => {
        await page.getByRole("button", { name }).click();
        await page
          .getByRole("alertdialog")
          .getByRole("button", { name })
          .click();
      };

      await page.goto(`/details/media/movie/${movieRequest.tmdbId.toString()}`);
      await waitForHydration(page.getByRole("button", { name: "Request" }));
      await expect
        .poll(() => requestSubscriptions.size, {
          message: "Wait for the page to subscribe to the movie's request",
        })
        .toBeGreaterThan(0);

      await confirmAction("Request");

      // Riven is waiting for a scraper, whose answer the scenario holds
      await expect(page.getByRole("status", { name: "Indexed" })).toBeVisible();

      await confirmAction("Pause");

      await expect(page.getByRole("status", { name: "Paused" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Pause" })).toBeHidden();

      // The scraper's answer comes in after all, and nothing is done with it
      await riven.control.releaseGate(movieRequest.scrapeGateKey);
      await riven.control.releaseGate(movieRequest.downloadGateKey);
      await page.reload();

      await expect(page.getByRole("status", { name: "Paused" })).toBeVisible();

      await waitForHydration(page.getByRole("button", { name: "Resume" }));
      await confirmAction("Resume");

      await expect(
        page.getByRole("status", { name: "Completed" }),
      ).toBeVisible();
    });
  });
});
