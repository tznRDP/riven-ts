import {
  Episode,
  MediaEntry,
  MediaItem,
  Movie,
  Season,
  Show,
} from "@repo/util-plugin-sdk/dto/entities";

import { ref } from "@mikro-orm/core";
import { expect } from "vitest";

import { it } from "#__tests__/test-context.ts";

import type { EntityManager } from "@mikro-orm/core";
import type { UUID } from "node:crypto";

async function getStates(em: EntityManager, ids: UUID[]) {
  const items = await em.fork().find(MediaItem, { id: { $in: ids } });

  return new Map(items.map(({ id, state }) => [id, state]));
}

it("pauses an indexed movie", async ({
  em,
  services: { mediaItemService },
  indexedMovieContext: { indexedMovie },
}) => {
  const pausedItem = await mediaItemService.pauseIndexedItem(indexedMovie.id);

  expect(pausedItem).toBeInstanceOf(Movie);
  expect(pausedItem.state).toBe("paused");

  await expect(
    em.fork().findOneOrFail(Movie, indexedMovie.id),
  ).resolves.toHaveProperty("state", "paused");
});

it("pauses an indexed show with its requested seasons and their episodes", async ({
  em,
  services: { mediaItemService },
  indexedShowContext: { indexedShow, seasons, episodes },
}) => {
  const [unrequestedSeason] = seasons.toReversed();

  expect.assert(unrequestedSeason);

  await em.nativeUpdate(
    MediaItem,
    {
      $or: [
        { id: unrequestedSeason.id },
        { id: { $in: unrequestedSeason.episodes.map(({ id }) => id) } },
      ],
    },
    { isRequested: false },
  );

  const pausedItem = await mediaItemService.pauseIndexedItem(indexedShow.id);

  expect(pausedItem).toBeInstanceOf(Show);
  expect(pausedItem.state).toBe("paused");

  const unrequestedIds = new Set<UUID>([
    unrequestedSeason.id,
    ...unrequestedSeason.episodes.map(({ id }) => id),
  ]);
  const states = await getStates(em, [
    indexedShow.id,
    ...seasons.map(({ id }) => id),
    ...episodes.map(({ id }) => id),
  ]);

  for (const [id, state] of states) {
    expect(state).toBe(unrequestedIds.has(id) ? "indexed" : "paused");
  }
});

it("refuses to pause a season, as only a movie or a show is indexed", async ({
  services: { mediaItemService },
  season,
}) => {
  await expect(mediaItemService.pauseIndexedItem(season.id)).rejects.toThrow(
    "isn't a movie or a show",
  );
});

it("resumes a paused show: its states are worked out afresh", async ({
  em,
  services: { mediaItemService },
  indexedShowContext: { indexedShow, seasons, episodes },
}) => {
  const [season] = seasons;
  const [episodeWithFile] = episodes;

  expect.assert(season && episodeWithFile);

  await mediaItemService.pauseIndexedItem(indexedShow.id);

  // A file for one episode, while the show was paused
  const episode = await em.findOneOrFail(Episode, episodeWithFile.id);

  em.create(MediaEntry, {
    fileSize: 1000,
    originalFilename: "Episode.mkv",
    mediaItem: ref(episode),
    provider: "test-provider",
    providerDownloadId: "test-download",
    downloadUrl: "https://example.com/Episode.mkv",
    plugin: "@repo/plugin-test",
  });

  await em.flush();

  const resumedItem = await mediaItemService.resumeMediaItem(indexedShow.id);

  expect(resumedItem.state).toBe("partially_completed");

  const states = await getStates(em, [
    season.id,
    ...episodes.map(({ id }) => id),
  ]);

  expect(states.get(episodeWithFile.id)).toBe("completed");
  expect(states.get(season.id)).toBe("partially_completed");
  expect(
    episodes
      .filter(({ id }) => id !== episodeWithFile.id)
      .map(({ id }) => states.get(id)),
  ).toStrictEqual(Array.from({ length: episodes.length - 1 }, () => "indexed"));
});

it("resumes a paused season without resuming its show", async ({
  em,
  services: { mediaItemService },
  indexedShowContext: { indexedShow, seasons },
}) => {
  const [season] = seasons;

  expect.assert(season);

  await mediaItemService.pauseIndexedItem(indexedShow.id);

  await mediaItemService.resumeMediaItem(season.id);

  const states = await getStates(em, [
    indexedShow.id,
    season.id,
    ...season.episodes.map(({ id }) => id),
  ]);

  expect(states.get(indexedShow.id)).toBe("paused");
  expect(states.get(season.id)).toBe("indexed");
  expect(
    season.episodes
      .map(({ id }) => states.get(id))
      .every((state) => state === "indexed"),
  ).toBe(true);

  await expect(
    em.fork().findOneOrFail(Season, season.id),
  ).resolves.toHaveProperty("state", "indexed");
});
