import { HttpResponse } from "msw/http";
import { expect, spyOn } from "storybook/test";

import { preview } from "#.storybook/preview.tsx";
import { knownScores } from "#components/media/ratings-row/known-scores.ts";
import { api } from "#mocks/graphql.ts";

import {
  unrequestedMovie,
  unrequestedShow,
} from "../media-details.fixtures.ts";
import { CollectionBanner } from "./collection-banner/collection-banner.tsx";
import { GET_ITEM_SEASONS } from "./item-seasons/_queries/get-item-seasons.query.ts";
import { MoreDetailsAside } from "./more-details-aside.tsx";
import {
  isShownRelease,
  languageCode,
  shownReleaseDates,
} from "./more-details.ts";

const meta = preview.meta({
  title: "Pages / SingleMediaItem / Components / MoreDetailsAside",
  component: MoreDetailsAside,
  decorators: [
    // The room it gets beside the overview on a wide screen: as tall as the poster
    (Story) => (
      <div className="h-96 w-160">
        <Story />
      </div>
    ),
  ],
});

export const Movie = meta.story({
  args: {
    releaseDates: unrequestedMovie.releaseDates?.filter(isShownRelease) ?? [],
    budget: unrequestedMovie.budget ?? null,
    revenue: unrequestedMovie.revenue ?? null,
    originCountry: unrequestedMovie.originCountry ?? [],
    language: languageCode(unrequestedMovie.language),
    runtime: unrequestedMovie.runtime ?? null,
    certification: unrequestedMovie.certification ?? null,
    scores: knownScores(unrequestedMovie.ratings),
    productionCompanies: unrequestedMovie.productionCompanies ?? [],
    homepage: unrequestedMovie.homepage ?? null,
    imdbId: unrequestedMovie.imdbId ?? null,
    externalLinks: [],
    directors: unrequestedMovie.directors ?? [],
  },
});

Movie.test(
  "Lists who directed the movie under what it cost, linking to them",
  async ({ canvas }) => {
    const revenue = canvas.getByText("Revenue");
    const directedBy = canvas.getByText("Directed by");

    await expect(directedBy.getBoundingClientRect().top).toBeGreaterThan(
      revenue.getBoundingClientRect().bottom,
    );
    await expect(
      canvas.getByRole("link", { name: "Andy Muschietti" }),
    ).toHaveAttribute("href", "/details/person/1500004");
  },
);

Movie.test(
  "Shows each detail next to its label, with amounts in whole dollars",
  async ({ canvas }) => {
    const budget = canvas.getByText("Budget");

    await expect(budget.nextElementSibling).toHaveTextContent("US$35,000,000");
  },
);

Movie.test(
  "Shows what it's rated at the end of the links",
  async ({ canvas }) => {
    const parentalGuide = canvas
      .getByRole("link", { name: "Parental Guide" })
      .getBoundingClientRect();
    const critics = canvas.getByRole("link", {
      name: "Rotten Tomatoes critics logo 85%",
    });
    const audience = canvas.getByRole("link", {
      name: "Rotten Tomatoes audience logo 84%",
    });
    const { left, right, top, bottom } = critics.getBoundingClientRect();

    await expect(critics).toHaveAttribute(
      "href",
      "https://www.rottentomatoes.com/m/it_2017",
    );
    await expect(left).toBeGreaterThan(parentalGuide.right);
    await expect(audience.getBoundingClientRect().left).toBeGreaterThan(right);
    await expect(top).toBeGreaterThanOrEqual(parentalGuide.top);
    await expect(bottom).toBeLessThanOrEqual(parentalGuide.bottom);
  },
);

Movie.test(
  "Shows how long it is, where it's from and its language",
  async ({ canvas }) => {
    const valueOf = (label: string) =>
      canvas.getByText(label).nextElementSibling;

    await expect(valueOf("Runtime")).toHaveTextContent("150 minutes");
    await expect(valueOf("Origin")).toHaveTextContent("US");
    await expect(valueOf("Language")).toHaveTextContent("EN");
  },
);

Movie.test(
  "Shows who it's for right after its parental guide",
  async ({ canvas }) => {
    const { left, right, top, bottom } = canvas
      .getByRole("link", { name: "Parental Guide" })
      .getBoundingClientRect();
    const rated = canvas.getByText("R");
    const box = rated.getBoundingClientRect();

    await expect(rated).toHaveTextContent("Rated R");
    await expect(box.left).toBeGreaterThan(right);
    await expect(box.left - right).toBeLessThan(right - left);
    await expect(box.top).toBeGreaterThan(top);
    await expect(box.bottom).toBeLessThan(bottom);
  },
);

Movie.test(
  "Links to the movie's website and its parental guide",
  async ({ args, canvas }) => {
    expect.assert(args.homepage);
    expect.assert(args.imdbId);

    await expect(canvas.getByRole("link", { name: "Website" })).toHaveAttribute(
      "href",
      args.homepage,
    );
    await expect(
      canvas.getByRole("link", { name: "Parental Guide" }),
    ).toHaveAttribute(
      "href",
      `https://www.imdb.com/title/${args.imdbId}/parentalguide/`,
    );
  },
);

// TMDB gives 0 for a revenue it doesn't know
export const UnknownRevenue = Movie.extend({
  args: { revenue: 0 },
});

UnknownRevenue.test(
  "Leaves the revenue out, with no stray 0 in its place",
  async ({ canvas }) => {
    await expect(canvas.getByText("Budget")).toBeVisible();
    await expect(canvas.queryByText("Revenue")).not.toBeInTheDocument();
    await expect(canvas.queryByText("0")).not.toBeInTheDocument();
  },
);

// A movie in a TMDB collection gets a link to it at the top
export const MovieInACollection = Movie.extend({
  args: {
    collection: unrequestedMovie.collection && (
      <CollectionBanner {...unrequestedMovie.collection} />
    ),
  },
});

MovieInACollection.test(
  "Fits the link to its collection in as well",
  async ({ canvas, canvasElement }) => {
    const column = canvasElement.querySelector("section");

    expect.assert(column);

    await expect(
      canvas.getByRole("link", { name: /it collection/iu }),
    ).toBeVisible();
    // Nothing spills out of the room the column has beside the poster
    await expect(column.scrollHeight).toBeLessThanOrEqual(column.clientHeight);
  },
);

// Shows have no release dates and no budget or revenue, but air dates, networks and creators
export const Show = meta.story({
  args: {
    releaseDates: [],
    budget: null,
    revenue: null,
    originCountry: unrequestedShow.originCountry ?? [],
    language: languageCode(unrequestedShow.language),
    runtime: unrequestedShow.runtime ?? null,
    certification: unrequestedShow.certification ?? null,
    scores: knownScores(unrequestedShow.ratings),
    productionCompanies: unrequestedShow.productionCompanies ?? [],
    homepage: unrequestedShow.homepage ?? null,
    imdbId: unrequestedShow.imdbId ?? null,
    externalLinks: [],
    showStatus: unrequestedShow.showStatus ?? null,
    airDates: {
      firstAired: unrequestedShow.firstAirDate ?? null,
      lastAired: unrequestedShow.lastAirDate ?? null,
      nextEpisode: null,
    },
    networks: unrequestedShow.networks ?? [],
    createdBy: unrequestedShow.createdBy ?? [],
  },
});

Show.test(
  "Shows the show's status, when it aired, and where",
  async ({ canvas }) => {
    await expect(canvas.getByText("Ended")).toBeVisible();
    await expect(canvas.getByText("First aired")).toBeVisible();
    await expect(canvas.getByText("Last aired")).toBeVisible();
    await expect(canvas.getByText("Netflix")).toBeVisible();
    await expect(
      canvas.getByText("Created by").nextElementSibling,
    ).toHaveTextContent("Christian Linke, Alex Yee");
  },
);

Show.test("Links each creator to their page", async ({ canvas }) => {
  await expect(
    canvas
      .getAllByRole("link", { name: /^(?:christian linke|alex yee)$/iu })
      .map((link) => link.getAttribute("href")),
  ).toStrictEqual(["/details/person/2140902", "/details/person/2140903"]);
});

Show.test(
  "Says Network for a show on one, and puts it under who made the show",
  async ({ canvas }) => {
    const network = canvas.getByText("Network");
    const production = canvas.getByText("Production");

    await expect(network.getBoundingClientRect().top).toBeGreaterThan(
      production.getBoundingClientRect().bottom,
    );
  },
);

Show.test(
  "Lists who created the show under when it aired",
  async ({ canvas }) => {
    const lastAired = canvas.getByText("Last aired");
    const createdBy = canvas.getByText("Created by");

    await expect(createdBy.getBoundingClientRect().top).toBeGreaterThan(
      lastAired.getBoundingClientRect().bottom,
    );
    await expect(createdBy.getBoundingClientRect().left).toBeCloseTo(
      lastAired.getBoundingClientRect().left,
      0,
    );
  },
);

Show.test(
  "Puts how the show airs beside where it's from and who made it",
  async ({ canvas }) => {
    const status = canvas.getByText("Status");
    const origin = canvas.getByText("Origin");
    const production = canvas.getByText("Production");

    await expect(origin.getBoundingClientRect().left).toBeGreaterThan(
      status.getBoundingClientRect().right,
    );
    await expect(production.getBoundingClientRect().top).toBeGreaterThan(
      origin.getBoundingClientRect().bottom,
    );
  },
);

// A show with its next episode scheduled
export const ShowStillAiring = Show.extend({
  args: {
    showStatus: "Returning Series",
    airDates: {
      firstAired: unrequestedShow.firstAirDate ?? null,
      lastAired: "2026-12-07T00:00:00.000Z",
      nextEpisode: {
        seasonNumber: 3,
        episodeNumber: 4,
        airDate: "2026-12-21T00:00:00.000Z",
      },
    },
  },
});

ShowStillAiring.test(
  "Shows the next episode instead of the last one",
  async ({ canvas }) => {
    await expect(canvas.getByText("Next episode")).toBeVisible();
    await expect(canvas.getByText(/^S03E04 ·/u)).toBeVisible();
    await expect(canvas.queryByText("Last aired")).not.toBeInTheDocument();
  },
);

// As on the show's page, which has its seasons: TVDB's, with this one in two parts
export const ShowWithItsSeasons = ShowStillAiring.extend({
  args: { showId: "371028" },
  beforeEach({ msw }) {
    msw.use(
      api.query(GET_ITEM_SEASONS, ({ variables: { id } }) =>
        HttpResponse.json({
          data: {
            tmdbItem: {
              __typename: "TmdbIndexerData",
              id,
              type: "show",
              seasons: [
                {
                  __typename: "IndexerSeason",
                  id: "season-4",
                  number: 4,
                  posterUrl: null,
                  episodes: [
                    {
                      __typename: "IndexerEpisode",
                      id: "season-4-episode-1",
                      number: 1,
                      airDate: "2026-12-21T00:00:00.000Z",
                    },
                  ],
                },
              ],
            },
          },
        }),
      ),
    );
  },
});

ShowWithItsSeasons.test(
  "Opens the next episode on the page, by its number there",
  async ({ canvas, userEvent }) => {
    const address = "/details/media/show/371028/seasons/4/episodes/1";
    const replaceState = spyOn(
      globalThis.history,
      "replaceState",
    ).mockReturnValue();
    const link = await canvas.findByRole("link", {
      name: "S04E01 · 21 Dec 2026",
    });

    await expect(link).toHaveAttribute("href", address);

    await userEvent.click(link);

    await expect(replaceState).toHaveBeenCalledWith(null, "", address);
  },
);

// A movie TMDB only lists a limited release for, like Above & Below
export const MovieWithOnlyALimitedRelease = Movie.extend({
  args: {
    releaseDates: shownReleaseDates([
      { type: "limited_theatrical", date: "2026-07-29T00:00:00.000Z" },
    ]),
  },
});

MovieWithOnlyALimitedRelease.test(
  "Shows when the movie came out instead, as Seerr does",
  async ({ canvas }) => {
    await expect(canvas.getByText("Released")).toBeVisible();
    await expect(canvas.queryByText("Limited")).not.toBeInTheDocument();
  },
);

export const CompaniesOnly = Show.extend({
  args: {
    originCountry: [],
    language: null,
    runtime: null,
    certification: null,
    scores: null,
    homepage: null,
    imdbId: null,
    showStatus: null,
    airDates: { firstAired: null, lastAired: null, nextEpisode: null },
    networks: [],
    createdBy: [],
  },
});

CompaniesOnly.test(
  "Leaves out the links when there are none",
  async ({ canvas }) => {
    await expect(canvas.queryByRole("link")).not.toBeInTheDocument();
  },
);
