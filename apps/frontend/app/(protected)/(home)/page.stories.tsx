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
  "Shows movies and shows trending today, and switches to this week",
  async ({ canvas, userEvent }) => {
    // Clicking while the initial queries are in flight suspends the new slot inside React's `act` scope, which stalls every pending query
    await canvas.findByRole(
      "heading",
      { name: "Avengers: Endgame" },
      { timeout: 5000 },
    );
    await expect(
      canvas.getByRole("heading", { name: "Breaking Bad" }),
    ).toBeInTheDocument();

    const trendingActions = within(
      canvas.getByRole("region", { name: "Trending actions" }),
    );

    await expect(
      trendingActions.getByRole("link", { name: "View All" }),
    ).toHaveAttribute("href", "/lists/trending");

    await userEvent.click(
      trendingActions.getByRole("button", { name: "This Week" }),
    );

    await expect(
      await canvas.findByRole(
        "heading",
        { name: "The Odyssey" },
        { timeout: 5000 },
      ),
    ).toBeInTheDocument();
    await expect(
      trendingActions.getByRole("link", { name: "View All" }),
    ).toHaveAttribute("href", "/lists/trending?time=week");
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
    ).toHaveAttribute("href", "/lists/popular");
    await expect(
      upcomingActions.getByRole("link", { name: "View All" }),
    ).toHaveAttribute("href", "/lists/upcoming");

    // Both rows have movies and shows at first
    await expect(
      canvas.getByRole("heading", { name: "Welcome Home" }),
    ).toBeInTheDocument();

    await userEvent.click(
      upcomingActions.getByRole("button", { name: "Shows" }),
    );

    await expect(
      await canvas.findByRole("heading", { name: "Welcome Home" }),
    ).toBeInTheDocument();
    await expect(
      upcomingActions.getByRole("link", { name: "View All" }),
    ).toHaveAttribute("href", "/lists/upcoming?type=show");
    await expect(
      canvas.queryByRole("heading", { name: "It: Chapter Three" }),
    ).not.toBeInTheDocument();
    // The other row stays as it was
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
