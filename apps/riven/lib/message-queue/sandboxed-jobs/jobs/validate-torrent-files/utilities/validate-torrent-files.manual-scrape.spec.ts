import { expect } from "vitest";

import { it } from "#__tests__/test-context.ts";

import {
  InvalidTorrentError,
  validateTorrentFiles,
} from "./validate-torrent-files.ts";

import type { MapItemsToFilesSandboxedJob } from "#message-queue/sandboxed-jobs/jobs/map-items-to-files/map-items-to-files.schema.ts";

type MappedFiles = MapItemsToFilesSandboxedJob["output"];

it.beforeAll(({ gqlServer: _gqlServer }) => undefined);

function createFile(name: string, size = 5_000_000_000) {
  return { name, path: `/${name}`, size, link: "http://example.com/file.mkv" };
}

it("uses the episodes a season pack picked by hand has, however few", async ({
  season,
  stream,
}) => {
  const [episode] = season.episodes;

  expect.assert(episode);

  const showTitle = season.show.getProperty("title");
  const mappedFiles = {
    movies: {},
    episodes: {
      [`${season.number.toString()}:${episode.number.toString()}`]: createFile(
        `${showTitle}.S${season.number.toString().padStart(2, "0")}E${episode.number.toString().padStart(2, "0")}.1080p.WEB-DL.mkv`,
      ),
    },
  } satisfies MappedFiles;

  await expect(
    validateTorrentFiles(season.id, stream.infoHash, mappedFiles, false),
  ).rejects.toThrow(InvalidTorrentError);

  const files = await validateTorrentFiles(
    season.id,
    stream.infoHash,
    mappedFiles,
    false,
    true,
  );

  expect(files).toHaveLength(1);
  expect(files[0]?.matchedMediaItemId).toBe(episode.id);
});

it("uses a movie picked by hand whatever its bitrate", async ({
  em,
  indexedMovieContext: { indexedMovie },
  overrideRuntimeSettings,
  stream,
}) => {
  indexedMovie.runtime = 100;

  await em.persist(indexedMovie).flush();

  overrideRuntimeSettings({
    general: { scraping: { maximumAverageBitrateMovies: 1 } },
  });

  const mappedFiles = {
    movies: {
      0: createFile(`${indexedMovie.title}.2024.2160p.WEB-DL.mkv`),
    },
    episodes: {},
  } satisfies MappedFiles;

  await expect(
    validateTorrentFiles(indexedMovie.id, stream.infoHash, mappedFiles, false),
  ).rejects.toThrow("Expected at least 1 valid files, but found 0");

  await expect(
    validateTorrentFiles(
      indexedMovie.id,
      stream.infoHash,
      mappedFiles,
      false,
      true,
    ),
  ).resolves.toMatchObject([{ matchedMediaItemId: indexedMovie.id }]);
});

it("uses the biggest video file of a movie picked by hand when none is named like a movie", async ({
  indexedMovieContext: { indexedMovie },
  stream,
}) => {
  const mappedFiles = {
    movies: {},
    episodes: {
      "1:1": createFile("Some.Show.S01E01.1080p.WEB-DL.mkv", 1_000_000_000),
      "1:2": createFile("Some.Show.S01E02.1080p.WEB-DL.mkv", 2_000_000_000),
    },
  } satisfies MappedFiles;

  await expect(
    validateTorrentFiles(
      indexedMovie.id,
      stream.infoHash,
      mappedFiles,
      true,
      true,
    ),
  ).resolves.toMatchObject([
    {
      name: "Some.Show.S01E02.1080p.WEB-DL.mkv",
      matchedMediaItemId: indexedMovie.id,
      isCachedFile: true,
    },
  ]);
});

it("uses the only video file of an episode picked by hand when it isn't named like the episode", async ({
  episode,
  stream,
}) => {
  const mappedFiles = {
    movies: {},
    episodes: {
      "abs:99": createFile("Some.Show.E99.1080p.WEB-DL.mkv"),
    },
  } satisfies MappedFiles;

  await expect(
    validateTorrentFiles(episode.id, stream.infoHash, mappedFiles, false, true),
  ).resolves.toMatchObject([{ matchedMediaItemId: episode.id }]);
});

it("refuses an episode picked by hand with several video files, none named like the episode", async ({
  episode,
  stream,
}) => {
  const mappedFiles = {
    movies: {},
    episodes: {
      "abs:98": createFile("Some.Show.E98.1080p.WEB-DL.mkv"),
      "abs:99": createFile("Some.Show.E99.1080p.WEB-DL.mkv"),
    },
  } satisfies MappedFiles;

  await expect(
    validateTorrentFiles(episode.id, stream.infoHash, mappedFiles, false, true),
  ).rejects.toThrow(
    `None of the release's video files could be matched to ${episode.fullTitle}`,
  );
});

it("refuses a season pack picked by hand with no episodes of the season", async ({
  season,
  stream,
}) => {
  const mappedFiles = {
    movies: {
      0: createFile("Some.Movie.2024.1080p.WEB-DL.mkv"),
    },
    episodes: {},
  } satisfies MappedFiles;

  await expect(
    validateTorrentFiles(season.id, stream.infoHash, mappedFiles, false, true),
  ).rejects.toThrow(InvalidTorrentError);
});

it("refuses a movie picked by hand whose only video file has no download link", async ({
  indexedMovieContext: { indexedMovie },
  stream,
}) => {
  const mappedFiles = {
    movies: {},
    episodes: {
      "1:1": { ...createFile("Some.Show.S01E01.1080p.WEB-DL.mkv"), link: "" },
    },
  } satisfies MappedFiles;

  await expect(
    validateTorrentFiles(
      indexedMovie.id,
      stream.infoHash,
      mappedFiles,
      false,
      true,
    ),
  ).rejects.toThrow(InvalidTorrentError);
});
