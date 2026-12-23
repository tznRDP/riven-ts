import { expect } from "storybook/test";

import { preview } from "#.storybook/preview.tsx";

import { unrequestedMovie } from "../media-details.fixtures.ts";
import { MoreDetailsPanel } from "./more-details-panel.tsx";
import { isShownRelease, languageName } from "./more-details.ts";

const meta = preview.meta({
  title: "Pages / SingleMediaItem / Components / MoreDetailsPanel",
  component: MoreDetailsPanel,
});

export const Movie = meta.story({
  args: {
    releaseDates: unrequestedMovie.releaseDates?.filter(isShownRelease) ?? [],
    budget: unrequestedMovie.budget ?? null,
    revenue: unrequestedMovie.revenue ?? null,
    originCountry: unrequestedMovie.originCountry ?? [],
    language: languageName(unrequestedMovie.language),
    productionCompanies: unrequestedMovie.productionCompanies ?? [],
    homepage: unrequestedMovie.homepage ?? null,
    imdbId: unrequestedMovie.imdbId ?? null,
    externalLinks: [],
    directors: unrequestedMovie.directors ?? [],
  },
});

Movie.test(
  "Shows the budget and revenue in whole dollars",
  async ({ canvas }) => {
    await expect(
      canvas.getByText("Budget").nextElementSibling,
    ).toHaveTextContent("US$35,000,000");
    await expect(
      canvas.getByText("Revenue").nextElementSibling,
    ).toHaveTextContent("US$719,766,009");
  },
);

Movie.test("Shows its language beside where it's from", async ({ canvas }) => {
  await expect(canvas.getByText("Origin").nextElementSibling).toHaveTextContent(
    "US",
  );
  await expect(
    canvas.getByText("Language").nextElementSibling,
  ).toHaveTextContent("English");
});

/** TMDB gives 0 for a revenue it doesn't know */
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
