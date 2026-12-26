import { DateTime } from "luxon";
import { expect, it } from "vitest";

import {
  airDateRows,
  formatCompanies,
  formatEpisodeCode,
  knownAmount,
  languageCode,
  shownReleaseDates,
} from "./more-details.ts";

const now = DateTime.fromISO("2026-12-14T12:00:00Z");

it("shows a movie's theatrical, digital and physical releases", () => {
  expect(
    shownReleaseDates(
      [
        { type: "limited_theatrical", date: "2026-07-29T00:00:00.000Z" },
        { type: "theatrical", date: "2026-08-07T00:00:00.000Z" },
        { type: "digital", date: "2026-09-01T00:00:00.000Z" },
        { type: "tv", date: "2027-01-01T00:00:00.000Z" },
      ],
      now,
    ),
  ).toStrictEqual([
    { type: "theatrical", date: "2026-08-07T00:00:00.000Z" },
    { type: "digital", date: "2026-09-01T00:00:00.000Z" },
  ]);
});

it("shows when a movie first came out when it has none of those, as Seerr does", () => {
  expect(
    shownReleaseDates(
      [
        { type: "tv", date: "2026-11-02T00:00:00.000Z" },
        { type: "limited_theatrical", date: "2026-07-29T00:00:00.000Z" },
      ],
      now,
    ),
  ).toStrictEqual([{ type: "released", date: "2026-07-29T00:00:00.000Z" }]);
});

it("says when a movie comes out when that's still to come", () => {
  expect(
    shownReleaseDates(
      [{ type: "limited_theatrical", date: "2027-02-14T00:00:00.000Z" }],
      now,
    ),
  ).toStrictEqual([{ type: "upcoming", date: "2027-02-14T00:00:00.000Z" }]);
});

it("counts a movie as out on the day it comes out", () => {
  expect(
    shownReleaseDates(
      [{ type: "limited_theatrical", date: "2026-12-14T00:00:00.000Z" }],
      now,
    ),
  ).toStrictEqual([{ type: "released", date: "2026-12-14T00:00:00.000Z" }]);
});

it("shows no release when TMDB has none", () => {
  expect(shownReleaseDates([], now)).toStrictEqual([]);
});

it("writes an episode's code as episode pages do", () => {
  expect(formatEpisodeCode(2, 4)).toBe("S02E04");
  expect(formatEpisodeCode(12, 105)).toBe("S12E105");
});

const firstAired = "2021-11-06T00:00:00.000Z";

it("gives a show's first air date and its next episode while it's airing", () => {
  expect(
    airDateRows(
      {
        firstAired,
        lastAired: "2026-11-16T00:00:00.000Z",
        nextEpisode: {
          seasonNumber: 2,
          episodeNumber: 4,
          airDate: "2026-12-21T00:00:00.000Z",
        },
      },
      now,
    ),
  ).toStrictEqual([
    { label: "First aired", date: firstAired },
    {
      label: "Next episode",
      episode: { seasonNumber: 2, episodeNumber: 4 },
      date: "2026-12-21T00:00:00.000Z",
    },
  ]);
});

it("gives when a show last aired once it has no next episode", () => {
  expect(
    airDateRows(
      {
        firstAired,
        lastAired: "2024-11-23T00:00:00.000Z",
        nextEpisode: null,
      },
      now,
    ),
  ).toStrictEqual([
    { label: "First aired", date: firstAired },
    { label: "Last aired", date: "2024-11-23T00:00:00.000Z" },
  ]);
});

it("leaves out the last air date when every episode aired the same day", () => {
  expect(
    airDateRows({ firstAired, lastAired: firstAired, nextEpisode: null }, now),
  ).toStrictEqual([{ label: "First aired", date: firstAired }]);
});

it("says when a show premieres before it has aired", () => {
  expect(
    airDateRows(
      {
        firstAired: "2027-03-01T00:00:00.000Z",
        lastAired: null,
        nextEpisode: {
          seasonNumber: 1,
          episodeNumber: 1,
          airDate: "2027-03-01T00:00:00.000Z",
        },
      },
      now,
    ),
  ).toStrictEqual([
    { label: "Premieres", date: "2027-03-01T00:00:00.000Z" },
    {
      label: "Next episode",
      episode: { seasonNumber: 1, episodeNumber: 1 },
      date: "2027-03-01T00:00:00.000Z",
    },
  ]);
});

it("has no air dates for a show TMDB has none for", () => {
  expect(
    airDateRows({ firstAired: null, lastAired: null, nextEpisode: null }, now),
  ).toStrictEqual([]);
});

it.each([0, -1, null, undefined])(
  "has no amount to show when TMDB gives %s",
  (amount) => {
    expect(knownAmount(amount)).toBeNull();
  },
);

it("lists production companies, with the country of those that share a name", () => {
  expect(formatCompanies([])).toBe("");
  expect(
    formatCompanies([
      { name: "New Line Cinema", originCountry: "US" },
      { name: "Lin Pictures", originCountry: "US" },
    ]),
  ).toBe("New Line Cinema, Lin Pictures");
  expect(
    formatCompanies([
      { name: "Vertigo Entertainment", originCountry: "US" },
      { name: "Lin Pictures", originCountry: "US" },
      { name: "VERTIGO Entertainment", originCountry: "GB" },
    ]),
  ).toBe(
    "Vertigo Entertainment [US], Lin Pictures, VERTIGO Entertainment [GB]",
  );
});

it("shows an amount TMDB knows", () => {
  expect(knownAmount(150_000_000)).toBe(150_000_000);
});

it.each([
  ["en", "EN"],
  ["th", "TH"],
  // TMDB's own code for Cantonese
  ["cn", "ZH"],
  // TMDB's code for a movie nothing is said in
  ["xx", null],
  [null, null],
])("shows %s as the language code %s", (code, shown) => {
  expect(languageCode(code)).toBe(shown);
});
