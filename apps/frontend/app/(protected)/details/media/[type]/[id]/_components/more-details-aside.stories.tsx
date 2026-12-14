import { expect } from "storybook/test";

import { preview } from "#.storybook/preview.tsx";

import {
  unrequestedMovie,
  unrequestedShow,
} from "../media-details.fixtures.ts";
import { CollectionBanner } from "./collection-banner/collection-banner.tsx";
import { MoreDetailsAside } from "./more-details-aside.tsx";
import { isShownRelease } from "./more-details.ts";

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
    spokenLanguages: unrequestedMovie.spokenLanguages ?? [],
    productionCompanies: unrequestedMovie.productionCompanies ?? [],
    homepage: unrequestedMovie.homepage ?? null,
    imdbId: unrequestedMovie.imdbId ?? null,
    externalLinks: [],
  },
});

Movie.test(
  "Shows each detail next to its label, with amounts in whole dollars",
  async ({ canvas }) => {
    const budget = canvas.getByText("Budget");

    await expect(budget.nextElementSibling).toHaveTextContent("US$35,000,000");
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

// Shows have no release dates and no budget or revenue
export const Show = meta.story({
  args: {
    releaseDates: [],
    budget: null,
    revenue: null,
    originCountry: unrequestedShow.originCountry ?? [],
    spokenLanguages: unrequestedShow.spokenLanguages ?? [],
    productionCompanies: unrequestedShow.productionCompanies ?? [],
    homepage: unrequestedShow.homepage ?? null,
    imdbId: unrequestedShow.imdbId ?? null,
    externalLinks: [],
  },
});

Show.test(
  "Puts where the show is from beside the companies that made it",
  async ({ canvas }) => {
    const origin = canvas.getByText("Origin");
    const production = canvas.getByText("Production");

    await expect(production.getBoundingClientRect().left).toBeGreaterThan(
      origin.getBoundingClientRect().right,
    );
  },
);

export const CompaniesOnly = Show.extend({
  args: {
    originCountry: [],
    spokenLanguages: [],
    homepage: null,
    imdbId: null,
  },
});

CompaniesOnly.test(
  "Leaves out the links when there are none",
  async ({ canvas }) => {
    await expect(canvas.queryByRole("link")).not.toBeInTheDocument();
  },
);
