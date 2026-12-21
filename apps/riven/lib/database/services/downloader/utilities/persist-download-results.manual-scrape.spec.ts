import {
  Episode,
  MediaEntry,
  MediaItem,
  Movie,
  Season,
  Stream,
  SubtitleEntry,
} from "@repo/util-plugin-sdk/dto/entities";
import { MediaItemDownloadErrorIncorrectState } from "@repo/util-plugin-sdk/schemas/events/media-item.download.incorrect-state.event";

import { ref } from "@mikro-orm/core";
import { expect } from "vitest";

import { it } from "#__tests__/test-context.ts";

import type { Services } from "#database/database.ts";
import type { MatchedFile } from "#message-queue/flows/process-media-item/steps/download/steps/find-valid-torrent/find-valid-torrent.schema.ts";
import type { EntityManager } from "@mikro-orm/core";
import type { Show } from "@repo/util-plugin-sdk/dto/entities";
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

async function getState(em: EntityManager, id: UUID) {
  const { state } = await em.fork().findOneOrFail(MediaItem, id);

  return state;
}

/**
 * A show added for a manual scrape, so paused, with only its first
 * `requestedSeasons` seasons requested, and a pack for its first season that a
 * scrape of that season found. Returns the pack and its files.
 */
async function seedPausedShowWithSeasonPack({
  em,
  show,
  seasons,
  requestedSeasons,
  services: { mediaItemService },
  createStream,
}: {
  em: EntityManager;
  show: Show;
  seasons: Season[];
  requestedSeasons: number;
  services: Services;
  createStream: () => Promise<Stream>;
}) {
  const unrequestedSeasons = seasons.slice(requestedSeasons);
  const unrequestedIds = [
    ...unrequestedSeasons,
    ...unrequestedSeasons.flatMap((season) => season.episodes.getItems()),
  ].map(({ id }) => id);

  if (unrequestedIds.length > 0) {
    await em.nativeUpdate(
      MediaItem,
      { id: { $in: unrequestedIds } },
      { isRequested: false },
    );
  }

  await mediaItemService.pauseIndexedItem(show.id);

  const [firstSeason] = seasons;

  expect.assert(firstSeason);

  const pack = await createStream();
  const fork = em.fork();
  const season = await fork.findOneOrFail(Season, firstSeason.id, {
    populate: ["episodes"],
  });

  season.streams.add(await fork.findOneOrFail(Stream, pack.infoHash));

  await fork.flush();

  const files = season.episodes
    .getItems()
    .map((episode) =>
      createMatchedFile(
        `Show.S01E${episode.number.toString()}.mkv`,
        episode.id,
      ),
    );

  return { season, pack, files };
}

it("completes a season picked by hand on a paused show, which stays paused while another requested season is", async ({
  em,
  factories: { streamFactory },
  indexedShowContext: { indexedShow, seasons },
  services,
}) => {
  const { season, pack, files } = await seedPausedShowWithSeasonPack({
    em,
    show: indexedShow,
    seasons,
    requestedSeasons: 2,
    services,
    createStream: async () => streamFactory.createOne(),
  });

  await services.downloaderService.downloadItem(
    season.id,
    { torrentId: "1", infoHash: pack.infoHash, provider: null, files },
    "@repo/plugin-test",
    true,
  );

  await expect(getState(em, season.id)).resolves.toBe("completed");
  await expect(getState(em, indexedShow.id)).resolves.toBe("paused");

  for (const { matchedMediaItemId } of files) {
    await expect(getState(em, matchedMediaItemId)).resolves.toBe("completed");
  }
});

it("makes a paused show a normal show once none of its requested seasons is paused", async ({
  em,
  factories: { streamFactory },
  indexedShowContext: { indexedShow, seasons },
  services,
}) => {
  const { season, pack, files } = await seedPausedShowWithSeasonPack({
    em,
    show: indexedShow,
    seasons,
    requestedSeasons: 1,
    services,
    createStream: async () => streamFactory.createOne(),
  });

  await services.downloaderService.downloadItem(
    season.id,
    { torrentId: "1", infoHash: pack.infoHash, provider: null, files },
    "@repo/plugin-test",
    true,
  );

  await expect(getState(em, indexedShow.id)).resolves.toBe("completed");
});

it("hands a paused show back to Riven once its last paused season is resumed", async ({
  em,
  factories: { streamFactory },
  indexedShowContext: { indexedShow, seasons },
  services,
}) => {
  const { season, pack, files } = await seedPausedShowWithSeasonPack({
    em,
    show: indexedShow,
    seasons,
    requestedSeasons: 2,
    services,
    createStream: async () => streamFactory.createOne(),
  });

  await services.downloaderService.downloadItem(
    season.id,
    { torrentId: "1", infoHash: pack.infoHash, provider: null, files },
    "@repo/plugin-test",
    true,
  );

  const [, secondSeason] = seasons;

  expect.assert(secondSeason);

  await services.mediaItemService.resumeMediaItem(secondSeason.id);

  await expect(getState(em, secondSeason.id)).resolves.toBe("indexed");
  await expect(getState(em, indexedShow.id)).resolves.toBe(
    "partially_completed",
  );
});
