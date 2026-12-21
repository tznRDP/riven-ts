import { expect, it } from "vitest";

import { checkFileRows, toFileRows } from "./file-mapping.ts";

const episodes = [21, 22, 23, 24].map((number) => ({
  seasonNumber: 8,
  number,
}));

const row = (name: string, season: string, episodeText: string) => ({
  path: `/Friends.S08/${name}`,
  name,
  size: 1,
  season,
  episodes: episodeText,
});

it("writes Riven's mapping into the rows, double episodes as a range", () => {
  expect(
    toFileRows([
      {
        path: "/a.mkv",
        name: "a.mkv",
        size: 1,
        seasonNumber: 8,
        episodeNumbers: [22, 23],
      },
      {
        path: "/b.mkv",
        name: "b.mkv",
        size: 2,
        seasonNumber: null,
        episodeNumbers: [],
      },
    ]),
  ).toStrictEqual([
    { path: "/a.mkv", name: "a.mkv", size: 1, season: "8", episodes: "22-23" },
    { path: "/b.mkv", name: "b.mkv", size: 2, season: "", episodes: "" },
  ]);
});

it("maps the files typed for, leaves empty rows out, and lists the episodes left without a file", () => {
  const { checks, mappedFiles, episodesWithoutFile } = checkFileRows(
    [
      row("Friends.S08E21.mkv", "8", "21"),
      row("Friends.S08E22-E23.mkv", "8", "22-23"),
      row("Extras.mkv", "", ""),
    ],
    episodes,
    "Friends: Season 8",
  );

  expect(checks).toStrictEqual([
    {
      mapping: {
        path: "/Friends.S08/Friends.S08E21.mkv",
        seasonNumber: 8,
        episodeNumbers: [21],
      },
    },
    {
      mapping: {
        path: "/Friends.S08/Friends.S08E22-E23.mkv",
        seasonNumber: 8,
        episodeNumbers: [22, 23],
      },
    },
    {},
  ]);
  expect(mappedFiles).toHaveLength(2);
  expect(episodesWithoutFile).toStrictEqual([{ seasonNumber: 8, number: 24 }]);
});

it.for([
  [["", "21"], "Add the season"],
  [["8", ""], "Add the episode"],
  [["eight", "21"], "The season is a number"],
  [["8", "twenty"], "Episodes are numbers, like 5 or 22-23"],
  [["9", "1"], 'S09E01 isn\'t part of "Friends: Season 8"'],
] as const)(
  "says what's wrong with %j: %s",
  ([[season, episodeText], error]) => {
    const { checks, mappedFiles } = checkFileRows(
      [row("File.mkv", season, episodeText)],
      episodes,
      "Friends: Season 8",
    );

    expect(checks).toStrictEqual([{ error }]);
    expect(mappedFiles).toStrictEqual([]);
  },
);

it("refuses a second file for an episode", () => {
  const { checks } = checkFileRows(
    [
      row("Friends.S08E22-E23.mkv", "8", "22-23"),
      row("Friends.S08E23.mkv", "8", "23"),
    ],
    episodes,
    "Friends: Season 8",
  );

  expect(checks[1]).toStrictEqual({ error: "S08E23 already has a file above" });
});
