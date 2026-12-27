import { getRouter } from "@storybook/nextjs-vite/navigation.mock";
import { expect, screen, waitFor, within } from "storybook/test";

import { preview } from "#.storybook/preview.tsx";
import {
  createDiscoverTotalHandler,
  createPicksHandler,
  createPopularPeopleHandler,
  createSearchHandler,
  createTmdbSearchHandlers,
  searchPageSize,
  studioHandlers,
} from "#mocks/handlers/explore.handler.ts";
import { createTmdbDiscoverHandler } from "#mocks/handlers/home.handler.ts";

import ExploreLayout from "./layout.tsx";
import ExplorePage from "./page.tsx";

/** The page's address, for what reads it from the router as well as for the page itself */
const at = (query: Record<string, string>) => ({
  args: { searchParams: Promise.resolve(query) },
  parameters: { nextjs: { navigation: { pathname: "/explore", query } } },
});

const meta = preview.meta({
  title: "Pages / Explore",
  component: ExplorePage,
  decorators: [
    (Story) => (
      <ExploreLayout params={Promise.resolve({})}>
        <Story />
      </ExploreLayout>
    ),
  ],
  args: {
    params: Promise.resolve({}),
    ...at({}).args,
  },
  beforeEach({ msw }) {
    msw.use(
      createPicksHandler(),
      createDiscoverTotalHandler(),
      createTmdbDiscoverHandler(),
      createPopularPeopleHandler(),
      ...studioHandlers,
      createSearchHandler(),
      ...createTmdbSearchHandlers(),
    );
  },
  parameters: {
    ...at({}).parameters,
    layout: "fullscreen",
    snapshot: {
      // Scrolling the Load More button into view would fetch the next page mid-snapshot
      fullPage: false,
    },
  },
});

export const Picks = meta.story();

Picks.test(
  "Shows a row of picks for each theme of the day",
  async ({ canvas }) => {
    const westerns = within(
      await canvas.findByRole("region", { name: "Westerns" }),
    );

    // Movies and shows take turns
    await expect(
      westerns
        .getAllByRole("heading", { level: 3 })
        .map((heading) => heading.textContent)
        .slice(0, 3),
    ).toEqual(["Western Movie 1", "Western Show 1", "Western Movie 2"]);
    await expect(
      westerns.getByRole("link", { name: "View All: Westerns" }),
    ).toHaveAttribute("href", "/explore?pick=westerns");
    await expect(
      canvas.getByRole("region", { name: "Made in Korea" }),
    ).toBeVisible();
    await expect(
      canvas.getByRole("link", { name: "Other picks" }),
    ).toHaveAttribute("href", "/explore?set=1");
  },
);

Picks.test("Has no title in two rows", async ({ canvas }) => {
  const nineties = within(
    await canvas.findByRole("region", { name: "Best of the 90s" }),
  );

  await expect(
    nineties.getByRole("heading", { name: "Nineties Movie 1" }),
  ).toBeVisible();
  await expect(
    nineties.queryByRole("heading", { name: "Western Movie 1" }),
  ).not.toBeInTheDocument();
});

Picks.test("Opens with one of the picks large", async ({ canvas }) => {
  const featured = within(
    await canvas.findByRole("region", { name: "Featured" }),
  );

  await expect(
    featured.getByRole("heading", { name: "Western Movie 1" }),
  ).toBeVisible();
  await expect(
    featured.getByText("What Western Movie 1 is about."),
  ).toBeVisible();
  await expect(
    featured.getByRole("link", { name: "View Details" }),
  ).toHaveAttribute("href", "/details/media/movie/western-movie-1");
});

Picks.test(
  "Surprises with a title that has a page, and then with another one",
  async ({ canvas, userEvent }) => {
    await userEvent.click(
      await canvas.findByRole("button", { name: "Surprise me" }),
    );

    const surprise = within(await screen.findByRole("dialog"));
    const first = await surprise.findByRole("heading", { level: 3 });
    const { textContent: firstTitle } = first;

    await expect(firstTitle).toMatch(/^Surprising/u);
    await expect(
      surprise.getByRole("link", { name: "View Details" }),
    ).toHaveAttribute(
      "href",
      expect.stringMatching(/^\/details\/media\/(?:movie|show)\/surprising-/u),
    );

    await userEvent.click(
      surprise.getByRole("button", { name: "Another one" }),
    );

    await waitFor(async () => {
      const second = await surprise.findByRole("heading", { level: 3 });

      await expect(second.textContent).not.toBe(firstTitle);
    });
  },
);

Picks.test(
  "Switches tabs in the address, without a step in the browser's history",
  async ({ canvas, userEvent }) => {
    await canvas.findByRole("region", { name: "Westerns" });

    await userEvent.click(canvas.getByRole("button", { name: "TV Shows" }));

    await expect(getRouter().replace).toHaveBeenCalledWith(
      "/explore?type=show",
      { scroll: false },
    );
  },
);

export const Shows = Picks.extend(at({ type: "show" }));

Shows.test("Only has picks of the tab's type", async ({ canvas }) => {
  await expect(
    await canvas.findByRole("heading", { name: "Western Show 1", level: 3 }),
  ).toBeVisible();
  await expect(
    canvas.queryByRole("heading", { name: /Movie/u }),
  ).not.toBeInTheDocument();
  await expect(
    canvas.getByRole("button", { name: "TV Shows" }),
  ).toHaveAttribute("aria-pressed", "true");
});

export const Theme = Picks.extend(at({ pick: "westerns" }));

Theme.test(
  "Lists everything in a theme, with the way back to the picks",
  async ({ canvas }) => {
    await expect(
      await canvas.findByRole("link", { name: /Clown in a Cornfield/u }),
    ).toHaveAttribute("href", "/details/media/movie/1156593");
    await expect(await canvas.findByText("1,234 titles")).toBeVisible();
    await expect(canvas.getByText("Westerns")).toBeVisible();
    await expect(
      canvas.getByRole("link", { name: "Back to the picks" }),
    ).toHaveAttribute("href", "/explore");
  },
);

export const People = Picks.extend(at({ type: "person" }));

People.test("Lists popular people", async ({ canvas }) => {
  await expect(
    await canvas.findByRole("link", { name: /Hailee Steinfeld.*Actress/u }),
  ).toHaveAttribute("href", "/details/person/130640");
  await expect(
    canvas.getByRole("link", { name: /Christopher Nolan.*Director/u }),
  ).toBeVisible();
});

export const Studios = Picks.extend(at({ type: "studio" }));

Studios.test("Lists studios to choose from", async ({ canvas }) => {
  await expect(
    await canvas.findByRole("link", { name: "A24" }),
  ).toHaveAttribute("href", "/explore?studio=41077");
  await expect(canvas.getByRole("link", { name: "Blumhouse" })).toBeVisible();
});

export const Studio = Picks.extend(at({ studio: "41077" }));

Studio.test(
  "Lists what a studio made, with the way back to the others",
  async ({ canvas }) => {
    await expect(
      await canvas.findByRole("link", { name: /Arcane/u }),
    ).toHaveAttribute("href", "/details/media/show/371028");
    await expect(await canvas.findByText("A24")).toBeVisible();
    await expect(
      canvas.getByRole("link", { name: "Back to the studios" }),
    ).toHaveAttribute("href", "/explore?type=studio");
  },
);

export const Search = Picks.extend(at({ query: "matrix" }));

Search.test("Finds movies, shows, people and studios", async ({ canvas }) => {
  await expect(
    await canvas.findByRole("link", { name: /Matrix Result 1\b/u }),
  ).toHaveAttribute("href", "/details/media/movie/1");
  await expect(
    canvas.getByRole("link", { name: /Matrix Result 2\b/u }),
  ).toHaveAttribute("href", "/details/media/show/2");
  await expect(
    canvas.getByRole("link", { name: /Hailee Steinfeld/u }),
  ).toHaveAttribute("href", "/details/person/130640");
  // The one without a logo is too little known to show here
  await expect(canvas.getByRole("link", { name: /A24/u })).toHaveAttribute(
    "href",
    "/explore?studio=41077",
  );
  await expect(canvas.getAllByRole("link")).toHaveLength(searchPageSize + 2);
  await expect(await canvas.findByText("1,041 results")).toBeVisible();
  await expect(
    canvas.queryByText(/Some sources could not be searched/u),
  ).not.toBeInTheDocument();
});

Search.test(
  "Loads more results until the search is exhausted",
  async ({ canvas, userEvent }) => {
    await userEvent.click(
      await canvas.findByRole("button", { name: /load more/iu }),
    );

    await expect(
      await canvas.findByRole("link", { name: /Matrix Result 21\b/u }),
    ).toBeInTheDocument();
    await expect(canvas.getAllByRole("link")).toHaveLength(
      searchPageSize * 2 + 2,
    );

    await userEvent.click(canvas.getByRole("button", { name: /load more/iu }));

    await waitFor(async () => {
      await expect(
        canvas.queryByRole("button", { name: /load more|loading/iu }),
      ).not.toBeInTheDocument();
    });
    await expect(canvas.getAllByRole("link")).toHaveLength(
      searchPageSize * 2 + 2,
    );
  },
);

Search.test(
  "Takes the search along to another tab",
  async ({ canvas, userEvent }) => {
    await canvas.findByRole("link", { name: /Matrix Result 1\b/u });

    await userEvent.click(canvas.getByRole("button", { name: "People" }));

    await expect(getRouter().replace).toHaveBeenCalledWith(
      "/explore?query=matrix&type=person",
      { scroll: false },
    );
  },
);

Search.test(
  "Only finds what the tab is about",
  at({ query: "matrix", type: "studio" }),
  async ({ canvas }) => {
    await expect(
      await canvas.findByRole("link", { name: /A24/u }),
    ).toBeVisible();
    await expect(
      canvas.getByRole("link", { name: /Blumhouse/u }),
    ).toBeVisible();
    await expect(
      canvas.queryByRole("link", { name: /Matrix Result/u }),
    ).not.toBeInTheDocument();
  },
);

export const WithPluginErrors = Search.extend({
  beforeEach({ msw }) {
    msw.use(
      createSearchHandler({
        errors: [
          {
            __typename: "QueryHandlerError",
            plugin: "@repo/plugin-tvdb",
            message: "Request timed out",
          },
          {
            __typename: "QueryHandlerError",
            plugin: "@repo/plugin-trakt",
            message: "Unauthorized",
          },
        ],
      }),
    );
  },
});

WithPluginErrors.test(
  "Lists the plugins that failed alongside the results",
  async ({ canvas }) => {
    const message = await canvas.findByText(
      "Some sources could not be searched: @repo/plugin-tvdb (Request timed out), @repo/plugin-trakt (Unauthorized)",
    );

    // Suspense briefly hides the resolved page whilst the async component re-renders
    await waitFor(async () => {
      await expect(message).toBeVisible();
    });

    await expect(
      canvas.getByRole("link", { name: /Matrix Result 1\b/u }),
    ).toBeVisible();
  },
);

export const NoResults = Picks.extend({
  ...at({ query: "zzzz", type: "movie" }),
  beforeEach({ msw }) {
    msw.use(
      createSearchHandler({ results: [] }),
      ...createTmdbSearchHandlers({ people: [], studios: [], total: 0 }),
    );
  },
});

NoResults.test(
  "Names the query, and offers to clear it",
  async ({ canvas }) => {
    const message = await canvas.findByText('No movies match "zzzz".');

    // Suspense briefly hides the resolved page whilst the async component re-renders
    await waitFor(async () => {
      await expect(message).toBeVisible();
    });

    await expect(
      canvas.getByRole("link", { name: "Clear search" }),
    ).toHaveAttribute("href", "/explore?type=movie");
  },
);
