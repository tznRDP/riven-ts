import { expect } from "vitest";

import { it } from "#__tests__/test-context.ts";
import { InvalidTorrentError } from "#message-queue/sandboxed-jobs/jobs/validate-torrent-files/utilities/validate-torrent-files.ts";

import { matchManualFiles } from "./match-manual-files.ts";

const files = [
  {
    name: "Show.S01E01-E02.mkv",
    path: "/Show.S01/Show.S01E01-E02.mkv",
    size: 3_000_000_000,
  },
  { name: "Bonus.mkv", path: "/Show.S01/Bonus.mkv", size: 500_000_000 },
];

it("matches files to the episodes they were mapped to by hand, a double episode to each of its episodes", async ({
  indexedShowContext: {
    seasons: [season],
  },
}) => {
  expect.assert(season);

  const [first, second] = season.episodes;

  expect.assert(first && second);

  const result = await matchManualFiles(
    season,
    files,
    [
      {
        path: "/Show.S01/Show.S01E01-E02.mkv",
        seasonNumber: season.number,
        episodeNumbers: [first.number, second.number],
      },
    ],
    true,
  );

  expect(result).toStrictEqual([
    expect.objectContaining({
      path: "/Show.S01/Show.S01E01-E02.mkv",
      matchedMediaItemId: first.id,
      isCachedFile: true,
    }),
    expect.objectContaining({
      path: "/Show.S01/Show.S01E01-E02.mkv",
      matchedMediaItemId: second.id,
      isCachedFile: true,
    }),
  ]);
});

it("finds a file by its name when the downloader gives its path differently", async ({
  indexedShowContext: {
    seasons: [season],
  },
}) => {
  expect.assert(season);

  const [result] = await matchManualFiles(
    season,
    [
      {
        name: "Show.S01E01-E02.mkv",
        path: "/downloads/Show.S01/Show.S01E01-E02.mkv",
        size: 3_000_000_000,
      },
      {
        name: "Bonus.mkv",
        path: "/downloads/Show.S01/Bonus.mkv",
        size: 500_000_000,
      },
    ],
    [
      {
        path: "/Show.S01/Bonus.mkv",
        seasonNumber: season.number,
        episodeNumbers: [1],
      },
    ],
    true,
  );

  expect(result).toMatchObject({ path: "/downloads/Show.S01/Bonus.mkv" });
});

it("refuses a file the release doesn't have", async ({
  indexedShowContext: {
    seasons: [season],
  },
}) => {
  expect.assert(season);

  await expect(
    matchManualFiles(
      season,
      files,
      [
        {
          path: "/Elsewhere.mkv",
          seasonNumber: season.number,
          episodeNumbers: [1],
        },
      ],
      true,
    ),
  ).rejects.toThrow(
    new InvalidTorrentError("The release has no file /Elsewhere.mkv"),
  );
});

it("refuses an episode the item doesn't cover", async ({
  indexedShowContext: {
    seasons: [season],
  },
}) => {
  expect.assert(season);

  await expect(
    matchManualFiles(
      season,
      files,
      [
        {
          path: "/Show.S01/Bonus.mkv",
          seasonNumber: season.number + 1,
          episodeNumbers: [1],
        },
      ],
      true,
    ),
  ).rejects.toThrow(`isn't part of ${season.fullTitle}`);
});

it("refuses two files for one episode", async ({
  indexedShowContext: {
    seasons: [season],
  },
}) => {
  expect.assert(season);

  await expect(
    matchManualFiles(
      season,
      files,
      [
        {
          path: "/Show.S01/Show.S01E01-E02.mkv",
          seasonNumber: season.number,
          episodeNumbers: [1, 2],
        },
        {
          path: "/Show.S01/Bonus.mkv",
          seasonNumber: season.number,
          episodeNumbers: [2],
        },
      ],
      true,
    ),
  ).rejects.toThrow("was given two files");
});
