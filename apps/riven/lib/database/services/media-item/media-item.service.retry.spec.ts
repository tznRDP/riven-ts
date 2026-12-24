import {
  Episode,
  ItemRequest,
  MediaEntry,
  MediaItem,
  Movie,
} from "@repo/util-plugin-sdk/dto/entities";

import { expect } from "vitest";

import { it as baseIt } from "#__tests__/test-context.ts";

import type { UUID } from "node:crypto";

const it = baseIt.extend("giveUpOn", ({ em }) => async (...ids: UUID[]) => {
  // Straight to the database, as saving an item works its state out again
  await em.nativeUpdate(
    MediaItem,
    { id: { $in: ids } },
    { state: "failed", failedScrapeAttempts: 10 },
  );
});

it("gives a movie Riven gave up on all its tries back", async ({
  em,
  giveUpOn,
  services: { mediaItemService },
  indexedMovieContext: { indexedMovie },
}) => {
  await giveUpOn(indexedMovie.id);
  await em.nativeUpdate(
    ItemRequest,
    { id: indexedMovie.itemRequest.id },
    { state: "failed" },
  );

  await mediaItemService.renewTries(indexedMovie.id);

  const movie = await em.fork().findOneOrFail(Movie, indexedMovie.id, {
    populate: ["itemRequest"],
  });

  expect(movie.state).toBe("indexed");
  expect(movie.failedScrapeAttempts).toBe(0);
  expect(movie.itemRequest.getProperty("state")).toBe("processing");

  await expect(
    mediaItemService.getItemsToRetry(indexedMovie.id),
  ).resolves.toStrictEqual([expect.objectContaining({ id: indexedMovie.id })]);
});

it("keeps the releases a movie has", async ({
  em,
  giveUpOn,
  services: { mediaItemService },
  scrapedMovieContext: { scrapedMovie, streams },
}) => {
  await giveUpOn(scrapedMovie.id);

  await mediaItemService.renewTries(scrapedMovie.id);

  const movie = await em
    .fork()
    .findOneOrFail(Movie, scrapedMovie.id, { populate: ["streams"] });

  expect(movie.state).toBe("scraped");
  expect(movie.streams).toHaveLength(streams.length);
});

it("keeps the files a show has, and only works on what it's missing", async ({
  em,
  giveUpOn,
  seeders: { seedPartiallyCompletedShow },
  services: { mediaItemService },
}) => {
  const { show } = await seedPartiallyCompletedShow();
  const missingEpisode = await em.findOneOrFail(Episode, {
    show,
    isSpecial: false,
    state: { $ne: "completed" },
  });
  const seasonId = missingEpisode.season.id;
  const fileCount = await em.count(MediaEntry, {});

  await giveUpOn(show.id, seasonId, missingEpisode.id);

  await mediaItemService.renewTries(show.id);

  const fork = em.fork();
  const statesOf = async (ids: UUID[]) => {
    const items = await fork.find(MediaItem, { id: { $in: ids } });

    return new Set(items.map(({ state }) => state));
  };

  await expect(statesOf([show.id, seasonId])).resolves.toStrictEqual(
    new Set(["partially_completed"]),
  );
  await expect(statesOf([missingEpisode.id])).resolves.toStrictEqual(
    new Set(["indexed"]),
  );
  await expect(
    fork.count(MediaItem, { failedScrapeAttempts: { $gt: 0 } }),
  ).resolves.toBe(0);
  await expect(fork.count(MediaItem, { state: "failed" })).resolves.toBe(0);
  await expect(fork.count(MediaEntry, {})).resolves.toBe(fileCount);

  const itemsToRetry = await mediaItemService.getItemsToRetry(show.id);

  expect(itemsToRetry.map(({ id }) => id)).toStrictEqual([seasonId]);
});

it("lets Riven look up a request again that failed on its own", async ({
  em,
  services: { mediaItemService },
  completedShowContext: { completedShow },
}) => {
  await em.nativeUpdate(
    ItemRequest,
    { id: completedShow.itemRequest.id },
    { state: "failed" },
  );

  await mediaItemService.renewTries(completedShow.id);

  await expect(
    em.fork().findOneOrFail(ItemRequest, completedShow.itemRequest.id),
  ).resolves.toHaveProperty("state", "requested");
});

it("leaves paused items paused", async ({
  em,
  services: { mediaItemService },
  indexedMovieContext: { indexedMovie },
}) => {
  await mediaItemService.pauseIndexedItem(indexedMovie.id);
  await mediaItemService.renewTries(indexedMovie.id);

  await expect(
    em.fork().findOneOrFail(Movie, indexedMovie.id),
  ).resolves.toHaveProperty("state", "paused");
  await expect(
    mediaItemService.getItemsToRetry(indexedMovie.id),
  ).resolves.toStrictEqual([]);
});
