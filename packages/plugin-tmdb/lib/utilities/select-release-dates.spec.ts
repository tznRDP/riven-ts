import { expect, it } from "vitest";

import { selectReleaseDates } from "./select-release-dates.ts";

const usReleases = {
  iso_3166_1: "US",
  release_dates: [
    { type: 1, release_date: "2026-09-10T00:00:00.000Z" },
    { type: 3, release_date: "2026-10-23T00:00:00.000Z" },
    { type: 4, release_date: "2026-12-08T00:00:00.000Z" },
    { type: 4, release_date: "2026-12-20T00:00:00.000Z" },
    { type: 5, release_date: "2027-01-12T00:00:00.000Z" },
  ],
};

const gbReleases = {
  iso_3166_1: "GB",
  release_dates: [{ type: 3, release_date: "2026-10-30T00:00:00.000Z" }],
};

const isoDates = (releaseDates: ReturnType<typeof selectReleaseDates>) =>
  releaseDates.map(({ type, date }) => [type, date.toISOString()]);

it("picks the earliest date of each release type for the locale's country, oldest first", () => {
  expect(
    isoDates(selectReleaseDates([gbReleases, usReleases], "en-US")),
  ).toStrictEqual([
    ["theatrical", "2026-10-23T00:00:00.000Z"],
    ["digital", "2026-12-08T00:00:00.000Z"],
    ["physical", "2027-01-12T00:00:00.000Z"],
  ]);
});

it("uses the locale's own country when it has dates", () => {
  expect(
    isoDates(selectReleaseDates([usReleases, gbReleases], "en-GB")),
  ).toStrictEqual([["theatrical", "2026-10-30T00:00:00.000Z"]]);
});

it("falls back to the US when the locale's country has no dates", () => {
  expect(
    selectReleaseDates([usReleases], "sv-SE").map(({ type }) => type),
  ).toStrictEqual(["theatrical", "digital", "physical"]);
});

it("falls back to every country when neither the locale's country nor the US has dates", () => {
  expect(
    isoDates(
      selectReleaseDates(
        [
          gbReleases,
          {
            iso_3166_1: "FR",
            release_dates: [
              { type: 3, release_date: "2026-10-28T00:00:00.000Z" },
              { type: 6, release_date: "2027-03-01T00:00:00.000Z" },
            ],
          },
        ],
        "sv-SE",
      ),
    ),
  ).toStrictEqual([
    ["theatrical", "2026-10-28T00:00:00.000Z"],
    ["tv", "2027-03-01T00:00:00.000Z"],
  ]);
});

it("leaves out premieres and dates it can't read", () => {
  expect(
    selectReleaseDates(
      [
        {
          iso_3166_1: "US",
          release_dates: [
            { type: 1, release_date: "2026-09-10T00:00:00.000Z" },
            { type: 4, release_date: "not a date" },
            { type: 2 },
          ],
        },
      ],
      "en-US",
    ),
  ).toStrictEqual([]);
});

it("returns nothing when TMDB has no release dates", () => {
  expect(selectReleaseDates([], "en-US")).toStrictEqual([]);
});
