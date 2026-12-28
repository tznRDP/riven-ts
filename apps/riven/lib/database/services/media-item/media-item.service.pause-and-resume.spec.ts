import {
  Episode,
  MediaEntry,
  MediaItem,
  Movie,
  Season,
  Show,
} from "@repo/util-plugin-sdk/dto/entities";

import { ref, RequestContext } from "@mikro-orm/core";
import { expect } from "vitest";

import { it as baseIt } from "#__tests__/test-context.ts";

import type { EntityManager } from "@mikro-orm/core";
import type { MediaItemState } from "@repo/util-plugin-sdk/dto/enums/media-item-state.enum";
import type { UUID } from "node:crypto";

const it = baseIt.extend(
  "resetItem",
  ({ em, services: { mediaItemService } }) =>
    async (id: UUID) =>
      RequestContext.create(em, async () =>
        mediaItemService.resetMediaItem(
          await mediaItemService.getMediaItemById(id),
        ),
      ),
);

async function getStates(em: EntityManager, ids: UUID[]) {
  const items = await em.fork().find(MediaItem, { id: { $in: ids } });

  return new Map(items.map(({ id, state }) => [id, state]));
}

/** The states of a show and what's in it, by their numbers, like `S06E02` */
async function getShowStates(em: EntityManager, showId: UUID) {
  const show = await em
    .fork()
    .findOneOrFail(Show, showId, { populate: ["seasons.episodes"] });
  const states: Record<string, MediaItemState> = { show: show.state };
  const toCode = (letter: string, number: number) =>
    `${letter}${number.toString().padStart(2, "0")}`;

  for (const season of show.seasons) {
    const seasonCode = toCode("S", season.number);

    states[seasonCode] = season.state;

    for (const episode of season.episodes) {
      states[`${seasonCode}${toCode("E", episode.number)}`] = episode.state;
    }
  }

  return states;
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

it("pauses what an airing show is missing, and keeps what it has", async ({
  em,
  seeders: { seedOngoingShow },
  services: { mediaItemService },
}) => {
  const { show } = await seedOngoingShow();
  const fileCount = await em.count(MediaEntry, {});

  const pausedItems = await mediaItemService.pauseMediaItem(show.id);

  expect(pausedItems.map(({ id }) => id)[0]).toBe(show.id);
  expect(pausedItems).toHaveLength(3);

  await expect(getShowStates(em, show.id)).resolves.toMatchObject({
    show: "paused",
    S05: "completed",
    S06: "paused",
    S06E01: "completed",
    S06E02: "paused",
    S06E03: "unreleased",
  });
  await expect(em.fork().count(MediaEntry, {})).resolves.toBe(fileCount);
  await expect(
    mediaItemService.getItemsToProcess(show.id),
  ).resolves.toStrictEqual([]);
});

it("pauses one season, and leaves the rest of its show going", async ({
  em,
  services: { mediaItemService },
  indexedShowContext: { indexedShow, seasons },
}) => {
  const [, season] = seasons;

  expect.assert(season);

  await mediaItemService.pauseMediaItem(season.id);

  await expect(getShowStates(em, indexedShow.id)).resolves.toMatchObject({
    show: "indexed",
    S01: "indexed",
    S02: "paused",
    S02E01: "paused",
  });

  // The show as a whole would bring the paused season along
  const itemsToProcess = await mediaItemService.getItemsToProcess(
    indexedShow.id,
  );

  expect(new Set(itemsToProcess.map(({ id }) => id))).toStrictEqual(
    new Set(seasons.filter(({ id }) => id !== season.id).map(({ id }) => id)),
  );
});

it("pauses one episode, and leaves the rest of its season going", async ({
  em,
  seeders: { seedOngoingShow },
  services: { mediaItemService },
}) => {
  const { show } = await seedOngoingShow();
  const episode = await em.findOneOrFail(Episode, { show, state: "indexed" });

  await mediaItemService.pauseMediaItem(episode.id);

  await expect(getShowStates(em, show.id)).resolves.toMatchObject({
    show: "partially_completed",
    S06: "partially_completed",
    S06E02: "paused",
    S06E03: "unreleased",
  });
  await expect(
    mediaItemService.getItemsToProcess(show.id),
  ).resolves.toStrictEqual([]);
});

it("completes a paused season once each of its episodes is there", async ({
  em,
  services: { mediaItemService },
  indexedShowContext: { indexedShow, seasons },
}) => {
  const [season] = seasons;

  expect.assert(season);

  await mediaItemService.pauseMediaItem(season.id);

  const episodes = await em
    .fork()
    .find(Episode, { season: season.id }, { orderBy: { number: "asc" } });
  const states: (MediaItemState | undefined)[] = [];

  for (const { id } of episodes) {
    em.create(MediaEntry, {
      fileSize: 1000,
      originalFilename: "Episode.mkv",
      mediaItem: ref(await em.findOneOrFail(Episode, id)),
      provider: "test-provider",
      providerDownloadId: "test-download",
      downloadUrl: "https://example.com/Episode.mkv",
      plugin: "@repo/plugin-test",
    });

    await em.flush();
    await mediaItemService.resumeMediaItem(id);

    const { S01: seasonState } = await getShowStates(em, indexedShow.id);

    states.push(seasonState);
  }

  expect(states.length).toBeGreaterThan(1);
  expect(states.pop()).toBe("completed");
  expect(new Set(states)).toStrictEqual(new Set(["paused"]));
});

it("resumes an airing show with only what it's missing", async ({
  em,
  seeders: { seedOngoingShow },
  services: { mediaItemService },
}) => {
  const { show } = await seedOngoingShow();
  const states = await getShowStates(em, show.id);
  const episode = await em.findOneOrFail(Episode, { show, state: "indexed" });

  await mediaItemService.pauseMediaItem(show.id);
  await mediaItemService.resumeMediaItem(show.id);

  await expect(getShowStates(em, show.id)).resolves.toStrictEqual(states);

  const itemsToRetry = await mediaItemService.getItemsToRetry(show.id);

  expect(itemsToRetry.map(({ id }) => id)).toStrictEqual([episode.id]);
});

it("doesn't leave a show paused once a season that's still airing is resumed", async ({
  em,
  resetItem,
  seeders: { seedOngoingShow },
  services: { mediaItemService },
}) => {
  const { show } = await seedOngoingShow();
  const [firstSeason, airingSeason] = await Promise.all([
    em.findOneOrFail(Season, { show, number: 1 }),
    em.findOneOrFail(Season, { show, number: 6 }),
  ]);

  await resetItem(firstSeason.id);
  await mediaItemService.pauseMediaItem(show.id);
  await mediaItemService.resumeMediaItem(airingSeason.id);

  await expect(getShowStates(em, show.id)).resolves.toMatchObject({
    show: "partially_completed",
    S01: "paused",
    S01E01: "paused",
    S06: "partially_completed",
    S06E02: "indexed",
  });
});

it("resumes a season that was out of tries as one that failed", async ({
  em,
  services: { mediaItemService },
  indexedShowContext: { indexedShow, seasons },
}) => {
  const [season] = seasons;

  expect.assert(season);

  // Straight to the database, as saving an item works its state out again
  await em.nativeUpdate(
    MediaItem,
    { id: season.id },
    { state: "failed", failedScrapeAttempts: 10 },
  );

  await mediaItemService.pauseMediaItem(indexedShow.id);

  await expect(getShowStates(em, indexedShow.id)).resolves.toMatchObject({
    show: "paused",
    S01: "paused",
  });

  await mediaItemService.resumeMediaItem(indexedShow.id);

  await expect(getShowStates(em, indexedShow.id)).resolves.toMatchObject({
    show: "indexed",
    S01: "failed",
    S02: "indexed",
  });
});

it("takes the pause off an item that's reset, as Riven starts on it again", async ({
  em,
  resetItem,
  services: { mediaItemService },
  scrapedMovieContext: { scrapedMovie },
}) => {
  await mediaItemService.pauseMediaItem(scrapedMovie.id);
  await resetItem(scrapedMovie.id);

  await expect(
    em.fork().findOneOrFail(Movie, scrapedMovie.id),
  ).resolves.toHaveProperty("state", "indexed");
});
