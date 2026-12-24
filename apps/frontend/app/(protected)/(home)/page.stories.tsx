import { expect, within } from "storybook/test";

import { preview } from "#.storybook/preview.tsx";
import HomePage from "#app/(protected)/(home)/page.tsx";
import {
  createRecentlyAddedHandler,
  createTmdbDiscoverHandler,
  createTmdbGenresHandler,
  createTmdbNowPlayingHandler,
  createTmdbTrendingMoviesHandler,
  createTmdbTrendingShowsHandler,
} from "#mocks/handlers/home.handler.ts";

const meta = preview.meta({
  title: "Pages / Home",
  component: HomePage,
  parameters: {
    layout: "fullscreen",
  },
});

export const Default = meta.story({
  beforeEach({ msw }) {
    msw.use(
      createTmdbNowPlayingHandler(),
      createTmdbTrendingMoviesHandler(),
      createTmdbTrendingShowsHandler(),
      createTmdbDiscoverHandler(),
      createTmdbGenresHandler(),
      createRecentlyAddedHandler([]),
    );
  },
});

Default.test(
  'Loads the correct items when the Trending Movies "This week" button is clicked',
  async ({ canvas, userEvent, step }) => {
    await step("View weekly trending movies", async () => {
      // Clicking while the initial queries are in flight suspends the new slot inside React's `act` scope, which stalls every pending query
      await canvas.findByRole(
        "heading",
        { name: /avengers/iu },
        { timeout: 5000 },
      );

      const trendingMoviesActions = await canvas.findByRole("region", {
        name: /trending movies actions/iu,
      });

      const thisWeekButton = await within(trendingMoviesActions).findByRole(
        "button",
        {
          name: /this week/iu,
        },
      );

      await userEvent.click(thisWeekButton);
    });

    const weeklyTrendingMovie = await canvas.findByRole(
      "heading",
      { name: /the odyssey/iu },
      { timeout: 5000 },
    );

    await expect(weeklyTrendingMovie).toBeInTheDocument();
  },
);

Default.test(
  'Navigates to the Trending Movies page when the Trending Movies "View all" button is clicked',
  async ({ canvas }) => {
    const trendingMoviesActions = await canvas.findByRole("region", {
      name: /trending movies actions/iu,
    });

    const viewAllButton = await within(trendingMoviesActions).findByRole(
      "link",
      { name: /view all/iu },
    );

    await expect(viewAllButton).toHaveAttribute(
      "href",
      "/lists/trending/movies",
    );
  },
);

Default.test(
  'Loads the correct items when the Trending Shows "This week" button is clicked',
  async ({ canvas, userEvent, step }) => {
    await step("View weekly trending shows", async () => {
      // Clicking while the initial queries are in flight suspends the new slot inside React's `act` scope, which stalls every pending query
      await canvas.findByRole(
        "heading",
        { name: /breaking bad/iu },
        { timeout: 5000 },
      );

      const trendingShowsActions = await canvas.findByRole("region", {
        name: /trending tv shows actions/iu,
      });

      const thisWeekButton = await within(trendingShowsActions).findByRole(
        "button",
        {
          name: /this week/iu,
        },
      );

      await userEvent.click(thisWeekButton);
    });

    const weeklyTrendingShow = await canvas.findByRole(
      "heading",
      { name: /arcane/iu },
      { timeout: 5000 },
    );

    await expect(weeklyTrendingShow).toBeInTheDocument();
  },
);

Default.test(
  'Navigates to the Trending Shows page when the Trending Shows "View all" button is clicked',
  async ({ canvas }) => {
    const trendingShowsActions = await canvas.findByRole("region", {
      name: /trending tv shows actions/iu,
    });

    const viewAllButton = await within(trendingShowsActions).findByRole(
      "link",
      { name: /view all/iu },
    );

    await expect(viewAllButton).toHaveAttribute(
      "href",
      "/lists/trending/shows",
    );
  },
);

Default.test(
  "Shows what's popular and what's coming, and switches either to shows",
  async ({ canvas, userEvent }) => {
    // Clicking while a query is in flight stalls it, so this waits for them all
    await canvas.findByRole(
      "heading",
      { name: "Clown in a Cornfield" },
      { timeout: 5000 },
    );
    await canvas.findByRole("heading", { name: "It: Chapter Three" });
    await canvas.findByRole("link", { name: "Horror" });

    const popularActions = within(
      canvas.getByRole("region", { name: "Popular actions" }),
    );
    const upcomingActions = within(
      canvas.getByRole("region", { name: "Upcoming actions" }),
    );

    await expect(
      popularActions.getByRole("link", { name: "View All" }),
    ).toHaveAttribute("href", "/lists/popular/movies");
    await expect(
      upcomingActions.getByRole("link", { name: "View All" }),
    ).toHaveAttribute("href", "/lists/upcoming/movies");

    await userEvent.click(
      upcomingActions.getByRole("button", { name: "Shows" }),
    );

    await expect(
      await canvas.findByRole("heading", { name: "Welcome Home" }),
    ).toBeInTheDocument();
    await expect(
      upcomingActions.getByRole("link", { name: "View All" }),
    ).toHaveAttribute("href", "/lists/upcoming/shows");
    // The other row stays on movies
    await expect(
      canvas.getByRole("heading", { name: "Clown in a Cornfield" }),
    ).toBeInTheDocument();
  },
);

Default.test(
  "Links each genre to a list of its movies, or of its shows",
  async ({ canvas, userEvent }) => {
    await canvas.findByRole(
      "heading",
      { name: "Clown in a Cornfield" },
      { timeout: 5000 },
    );
    await canvas.findByRole("heading", { name: "It: Chapter Three" });

    await expect(
      await canvas.findByRole("link", { name: "Horror" }),
    ).toHaveAttribute("href", "/lists/genres/movies/27");

    const genresActions = within(
      canvas.getByRole("region", { name: "Genres actions" }),
    );

    await userEvent.click(genresActions.getByRole("button", { name: "Shows" }));

    await expect(
      await canvas.findByRole("link", { name: "Action & Adventure" }),
    ).toHaveAttribute("href", "/lists/genres/shows/10759");
    // Every genre is in the row already
    await expect(genresActions.queryByRole("link")).not.toBeInTheDocument();
  },
);

export const WithRecentlyAdded = Default.extend({
  beforeEach({ msw }) {
    msw.use(createRecentlyAddedHandler());
  },
});
