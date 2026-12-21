import { expect, it } from "vitest";

import { proposeFileMapping } from "./propose-file-mapping.ts";

import type { MappableEpisode } from "./propose-file-mapping.ts";

const file = (path: string, size = 1_500_000_000) => ({
  path,
  name: path.split("/").at(-1) ?? path,
  size,
});

const episodes = (
  seasonNumber: number,
  numbers: number[],
  firstAbsoluteNumber: number,
): MappableEpisode[] =>
  numbers.map((number, index) => ({
    seasonNumber,
    number,
    absoluteNumber: firstAbsoluteNumber + index,
  }));

it("maps a season pack by season and episode, giving a double episode both of its episodes", () => {
  const result = proposeFileMapping(
    [
      file("Friends.S08/Friends.S08E24.mkv"),
      file("Friends.S08/Friends.S08E22-E23.mkv", 2_800_000_000),
      file("Friends.S08/Friends.S08E21.mkv"),
    ],
    episodes(8, [21, 22, 23, 24], 189),
  );

  expect(
    result.map(({ name, seasonNumber, episodeNumbers }) => ({
      name,
      seasonNumber,
      episodeNumbers,
    })),
  ).toStrictEqual([
    { name: "Friends.S08E21.mkv", seasonNumber: 8, episodeNumbers: [21] },
    {
      name: "Friends.S08E22-E23.mkv",
      seasonNumber: 8,
      episodeNumbers: [22, 23],
    },
    { name: "Friends.S08E24.mkv", seasonNumber: 8, episodeNumbers: [24] },
  ]);
});

it("maps absolute numbers to the episodes with them", () => {
  const result = proposeFileMapping(
    [file("Anime/Anime - 013.mkv"), file("Anime/Anime - 014.mkv")],
    episodes(2, [1, 2], 13),
  );

  expect(
    result.map(({ seasonNumber, episodeNumbers }) => ({
      seasonNumber,
      episodeNumbers,
    })),
  ).toStrictEqual([
    { seasonNumber: 2, episodeNumbers: [1] },
    { seasonNumber: 2, episodeNumbers: [2] },
  ]);
});

it("leaves the files of other episodes, and those it can't place, unmapped and last", () => {
  const result = proposeFileMapping(
    [
      file("Show.S03E01.mkv"),
      file("Show Behind the Scenes.mkv"),
      file("Show.S02E01.mkv"),
    ],
    episodes(2, [1], 13),
  );

  expect(
    result.map(({ name, seasonNumber, episodeNumbers }) => ({
      name,
      seasonNumber,
      episodeNumbers,
    })),
  ).toStrictEqual([
    { name: "Show.S02E01.mkv", seasonNumber: 2, episodeNumbers: [1] },
    {
      name: "Show Behind the Scenes.mkv",
      seasonNumber: null,
      episodeNumbers: [],
    },
    { name: "Show.S03E01.mkv", seasonNumber: null, episodeNumbers: [] },
  ]);
});

it("gives an episode picked on its own the release's only video file, whatever it's called", () => {
  const [result] = proposeFileMapping(
    [
      file("Some.Release.1080p/release.mkv"),
      file("Some.Release.1080p/release.nfo", 2_000),
    ],
    episodes(2, [5], 17),
  );

  expect(result).toMatchObject({
    name: "release.mkv",
    seasonNumber: 2,
    episodeNumbers: [5],
  });
});

it("leaves out files that aren't videos", () => {
  const result = proposeFileMapping(
    [
      file("Show.S02E01.mkv"),
      file("Show.S02E01.srt", 40_000),
      file("Show.S02.nfo", 2_000),
    ],
    episodes(2, [1, 2], 13),
  );

  expect(result.map(({ name }) => name)).toStrictEqual(["Show.S02E01.mkv"]);
});

it("leaves a sample unmapped when the episode it's cut from is there too", () => {
  const result = proposeFileMapping(
    [
      file("Sample/show.s02e01.sample.mkv", 30_000_000),
      file("Show.S02E01.mkv"),
    ],
    episodes(2, [1, 2], 13),
  );

  expect(
    result.map(({ name, episodeNumbers }) => ({ name, episodeNumbers })),
  ).toStrictEqual([
    { name: "Show.S02E01.mkv", episodeNumbers: [1] },
    { name: "show.s02e01.sample.mkv", episodeNumbers: [] },
  ]);
});
