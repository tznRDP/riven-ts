import { expect, it } from "vitest";

import { toTmdbRating } from "./to-tmdb-rating.ts";

it("rounds the score to one decimal and links to the movie on TMDB", () => {
  expect(
    toTmdbRating("movie", "376570", { voteAverage: 6.789, voteCount: 4321 }),
  ).toStrictEqual({
    logo: "tmdb.svg",
    score: "6.8",
    url: "https://www.themoviedb.org/movie/376570",
  });
});

it("links to a show's TV page", () => {
  expect(
    toTmdbRating("tv", "94605", { voteAverage: 8.75, voteCount: 5000 })?.url,
  ).toBe("https://www.themoviedb.org/tv/94605");
});

it("returns null when nobody has voted yet", () => {
  expect(
    toTmdbRating("movie", "1", { voteAverage: 0, voteCount: 0 }),
  ).toBeNull();
});

it("returns null when the votes are missing", () => {
  expect(toTmdbRating("movie", "1", {})).toBeNull();
});
