import {
  Episode,
  MediaEntry,
  MediaItem,
  Movie,
  SubtitleEntry,
} from "@repo/util-plugin-sdk/dto/entities";
import { MediaItemDownloadErrorIncorrectState } from "@repo/util-plugin-sdk/schemas/events/media-item.download.incorrect-state.event";

import { ref } from "@mikro-orm/core";
import { expect } from "vitest";

import { it } from "#__tests__/test-context.ts";

import type { MatchedFile } from "#message-queue/flows/process-media-item/steps/download/steps/find-valid-torrent/find-valid-torrent.schema.ts";
import type { UUID } from "node:crypto";

function createMatchedFile(name: string, matchedMediaItemId: UUID) {
  return {
    size: 1024,
    link: `http://example.com/${name}`,
    name,
    path: `/${name}`,
    matchedMediaItemId,
    isCachedFile: true,
  } satisfies MatchedFile;
}

it("replaces a completed movie's files, subtitles included, with those of a release picked by hand", async ({
  em,
  factories: { subtitleEntryFactory },
  completedMovieContext: { completedMovie, streams },
  services: { downloaderService },
}) => {
  const [, pickedStream] = streams;

  expect.assert(pickedStream);

  em.persist(completedMovie);

  completedMovie.filesystemEntries.add(
    subtitleEntryFactory.makeOne({ mediaItem: ref(completedMovie) }),
  );

  await em.flush();

  const updatedItem = await downloaderService.downloadItem(
    completedMovie.id,
    {
      torrentId: "2",
      infoHash: pickedStream.infoHash,
      provider: null,
      files: [createMatchedFile("Picked.Release.mkv", completedMovie.id)],
    },
    "@repo/plugin-test",
    true,
  );

  expect(updatedItem.state).toBe("completed");
  expect(updatedItem.activeStream?.getProperty("infoHash")).toBe(
    pickedStream.infoHash,
  );

  const entries = await em
    .fork()
    .find(MediaEntry, { mediaItem: completedMovie.id });

  expect(entries.map(({ originalFilename }) => originalFilename)).toStrictEqual(
    ["Picked.Release.mkv"],
  );

  await expect(
    em.fork().count(SubtitleEntry, { mediaItem: completedMovie.id }),
  ).resolves.toBe(0);
});

it("completes a failed movie with a release picked by hand", async ({
  em,
  scrapedMovieContext: {
    scrapedMovie,
    streams: [stream],
  },
  services: { downloaderService },
}) => {
  expect.assert(stream);

  // Bypasses the state subscriber, which would otherwise recompute the state on flush
  await em.nativeUpdate(
    MediaItem,
    { id: scrapedMovie.id },
    { state: "failed", failedScrapeAttempts: 99 },
  );

  const updatedItem = await downloaderService.downloadItem(
    scrapedMovie.id,
    {
      torrentId: "1",
      infoHash: stream.infoHash,
      provider: null,
      files: [createMatchedFile("Picked.Release.mkv", scrapedMovie.id)],
    },
    "@repo/plugin-test",
    true,
  );

  expect(updatedItem.state).toBe("completed");

  const movie = await em.fork().findOneOrFail(Movie, scrapedMovie.id);

  expect(movie.state).toBe("completed");
  expect(movie.failedScrapeAttempts).toBe(0);
});

it("still refuses a failed movie when the release wasn't picked by hand", async ({
  em,
  scrapedMovieContext: {
    scrapedMovie,
    streams: [stream],
  },
  services: { downloaderService },
}) => {
  expect.assert(stream);

  await em.nativeUpdate(
    MediaItem,
    { id: scrapedMovie.id },
    { state: "failed" },
  );

  await expect(
    downloaderService.downloadItem(
      scrapedMovie.id,
      {
        torrentId: "1",
        infoHash: stream.infoHash,
        provider: null,
        files: [createMatchedFile("Release.mkv", scrapedMovie.id)],
      },
      "@repo/plugin-test",
    ),
  ).rejects.toThrow(MediaItemDownloadErrorIncorrectState);
});

it("replaces the files of the episodes a season pack picked by hand covers, whatever their state", async ({
  em,
  completedShowContext: {
    seasons: [season],
    streams: [, pickedStream],
  },
  services: { downloaderService },
}) => {
  expect.assert(season && pickedStream);

  const [completedEpisode, failedEpisode, untouchedEpisode] =
    await season.episodes.loadItems();

  expect.assert(completedEpisode && failedEpisode && untouchedEpisode);

  season.streams.add(pickedStream);

  await em.persist(season).flush();

  await em.nativeUpdate(
    MediaItem,
    { id: failedEpisode.id },
    { state: "failed", failedScrapeAttempts: 99 },
  );

  await em.nativeDelete(MediaEntry, { mediaItem: failedEpisode.id });

  const fork = em.fork();
  const filenamesOf = async (episodeId: UUID) => {
    const entries = await fork.find(MediaEntry, { mediaItem: episodeId });

    return entries.map(({ originalFilename }) => originalFilename);
  };
  const untouchedFilenames = await filenamesOf(untouchedEpisode.id);

  expect(untouchedFilenames).toHaveLength(1);

  await downloaderService.downloadItem(
    season.id,
    {
      torrentId: "2",
      infoHash: pickedStream.infoHash,
      provider: null,
      files: [
        createMatchedFile("Show.S01E01.mkv", completedEpisode.id),
        createMatchedFile("Show.S01E02.mkv", failedEpisode.id),
      ],
    },
    "@repo/plugin-test",
    true,
  );

  fork.clear();

  await expect(filenamesOf(completedEpisode.id)).resolves.toStrictEqual([
    "Show.S01E01.mkv",
  ]);
  await expect(filenamesOf(failedEpisode.id)).resolves.toStrictEqual([
    "Show.S01E02.mkv",
  ]);
  await expect(filenamesOf(untouchedEpisode.id)).resolves.toStrictEqual(
    untouchedFilenames,
  );

  const episodes = await fork.find(Episode, {
    id: { $in: [completedEpisode.id, failedEpisode.id] },
  });

  expect(episodes.map(({ state }) => state)).toStrictEqual([
    "completed",
    "completed",
  ]);
  expect(
    episodes.map(({ activeStream }) => activeStream?.unwrap().infoHash),
  ).toStrictEqual([pickedStream.infoHash, pickedStream.infoHash]);
});
