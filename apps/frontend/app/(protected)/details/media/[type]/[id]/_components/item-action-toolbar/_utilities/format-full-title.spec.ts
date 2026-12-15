import { expect, it } from "vitest";

import { formatFullTitle } from "./format-full-title.ts";

it("keeps a movie's or a show's title as it is", () => {
  expect(formatFullTitle({ title: "Batman Begins" })).toBe("Batman Begins");
});

it("puts the show's title before a season's", () => {
  expect(
    formatFullTitle({
      title: "Season 2",
      showTitle: "Sweet Home",
      seasonNumber: 2,
    }),
  ).toBe("Sweet Home: Season 2");
});

it("puts the show's title and the episode's code before an episode's title", () => {
  expect(
    formatFullTitle({
      title: "Episode 1",
      showTitle: "Sweet Home",
      seasonNumber: 2,
      episodeNumber: 1,
    }),
  ).toBe("Sweet Home: S02E01 · Episode 1");
});
