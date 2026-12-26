import { Settings } from "luxon";
import { expect, it, onTestFinished } from "vitest";

import { findNextEpisode } from "./find-next-episode.ts";

const on = (day: string) => `${day}T00:00:00.000Z`;

const seasons = [
  { number: 0, episodes: [{ number: 1, airDate: on("2027-01-08") }] },
  {
    number: 1,
    episodes: [
      { number: 1, airDate: on("2023-07-06") },
      { number: 2, airDate: on("2023-07-13") },
    ],
  },
  {
    number: 2,
    episodes: [
      { number: 1, airDate: on("2027-01-08") },
      { number: 2, airDate: on("2027-01-15") },
      { number: 3, airDate: null },
    ],
  },
];

it("finds the episode with the same numbers", () => {
  expect(
    findNextEpisode(seasons, {
      seasonNumber: 2,
      episodeNumber: 2,
      airDate: on("2027-01-15"),
    }),
  ).toStrictEqual({ season: 2, episode: 2 });
});

it("takes the same numbers a day apart, or without a date, for the same episode", () => {
  expect(
    findNextEpisode(seasons, {
      seasonNumber: 2,
      episodeNumber: 2,
      airDate: on("2027-01-14"),
    }),
  ).toStrictEqual({ season: 2, episode: 2 });
  expect(
    findNextEpisode(seasons, {
      seasonNumber: 2,
      episodeNumber: 3,
      airDate: on("2027-01-22"),
    }),
  ).toStrictEqual({ season: 2, episode: 3 });
});

it("finds an episode TMDB numbers differently by the day it airs", () => {
  // Every episode is in one season there
  expect(
    findNextEpisode(seasons, {
      seasonNumber: 1,
      episodeNumber: 3,
      airDate: on("2027-01-08"),
    }),
  ).toStrictEqual({ season: 2, episode: 1 });
  // The same numbers are an old episode here
  expect(
    findNextEpisode(seasons, {
      seasonNumber: 1,
      episodeNumber: 2,
      airDate: on("2027-01-15"),
    }),
  ).toStrictEqual({ season: 2, episode: 2 });
});

it("goes by the databases' days on a server in any time zone", () => {
  const { defaultZone } = Settings;

  onTestFinished(() => {
    Settings.defaultZone = defaultZone;
  });

  // Where it's still the evening before
  Settings.defaultZone = "America/New_York";

  expect(
    findNextEpisode(seasons, {
      seasonNumber: 1,
      episodeNumber: 3,
      airDate: "2027-01-08",
    }),
  ).toStrictEqual({ season: 2, episode: 1 });
});

it("finds nothing when TVDB doesn't have the episode yet", () => {
  expect(
    findNextEpisode(seasons, {
      seasonNumber: 3,
      episodeNumber: 1,
      airDate: on("2028-01-01"),
    }),
  ).toBeNull();
  expect(
    findNextEpisode(seasons, {
      seasonNumber: 3,
      episodeNumber: 1,
      airDate: null,
    }),
  ).toBeNull();
  expect(
    findNextEpisode([], { seasonNumber: 1, episodeNumber: 1, airDate: null }),
  ).toBeNull();
});
