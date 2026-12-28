import {
  Episode,
  ItemRequest,
  Season,
} from "@repo/util-plugin-sdk/dto/entities";

import { expect, vi } from "vitest";
import { waitFor } from "xstate";

import { services } from "#database/database.ts";
import { flow } from "#message-queue/flows/producer.ts";
import { logger } from "#utilities/logger/logger.ts";
import { getRuntimeSettings } from "#utilities/runtime-settings.ts";

import { it as baseIt } from "./helpers/test-context.ts";

import type { MediaItem } from "@repo/util-plugin-sdk/dto/entities";
import type { MockInstance } from "vitest";

const it = baseIt.extend("spyOnAddBulk", () => () => vi.spyOn(flow, "addBulk"));

/** The media items that were enqueued, with the step each one goes on from */
const getEnqueuedSteps = (
  flowAddBulkSpy: MockInstance<(typeof flow)["addBulk"]>,
) =>
  new Map(
    flowAddBulkSpy.mock.calls
      .flatMap(([jobs]) => jobs)
      .filter(({ queueName }) => queueName === "process-media-item")
      .map(({ data }) => {
        const { mediaItem, step } = data as {
          mediaItem: MediaItem;
          step: string;
        };

        return [mediaItem.id, step] as const;
      }),
  );

it("enqueues an item processor job for each incomplete item request in the database, and none for a paused one", async ({
  actor,
  em,
  factories: { showItemRequestFactory, movieItemRequestFactory },
  flowAddSpy,
}) => {
  const itemsLeftAlone = [
    showItemRequestFactory.makeEntity({
      imdbId: "tt1234560",
      state: "completed",
    }),
    // Made for a manual scrape
    movieItemRequestFactory.makeEntity({
      imdbId: "tt1234567",
      state: "paused",
    }),
  ];

  const incompleteItems = [
    movieItemRequestFactory.makeEntity({
      imdbId: "tt1234561",
      state: "unreleased",
    }),
    movieItemRequestFactory.makeEntity({
      imdbId: "tt1234562",
      state: "requested",
    }),
    showItemRequestFactory.makeEntity({
      imdbId: "tt1234563",
      state: "requested",
    }),
    showItemRequestFactory.makeEntity({
      imdbId: "tt1234564",
      state: "failed",
    }),
    showItemRequestFactory.makeEntity({
      imdbId: "tt1234565",
      state: "failed",
    }),
    showItemRequestFactory.makeEntity({
      imdbId: "tt1234566",
      state: "ongoing",
    }),
  ];

  await em
    .getRepository(ItemRequest)
    .insertMany([...itemsLeftAlone, ...incompleteItems]);

  actor.start();

  await waitFor(actor, (state) => state.matches("Running"));

  for (const item of incompleteItems) {
    await vi.waitFor(() => {
      expect(flowAddSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          queueName: "process-item-request",
          data: expect.objectContaining({
            itemRequestId: item.id,
          }),
        }),
      );
    });
  }

  for (const item of itemsLeftAlone) {
    expect(flowAddSpy).not.toHaveBeenCalledWith(
      expect.objectContaining({
        queueName: "process-item-request",
        data: expect.objectContaining({
          itemRequestId: item.id,
        }),
      }),
    );
  }
});

it('enqueues a media item processor job in the "scrape" step for each incomplete indexed media item', async ({
  spyOnAddBulk,
  actor,
  seeders: { seedIndexedMovie },
}) => {
  const flowAddBulkSpy = spyOnAddBulk().mockResolvedValue([]);

  const indexedMovies = await seedIndexedMovie(3);

  actor.start();

  await waitFor(actor, (state) => state.matches("Running"));

  for (const { movie } of indexedMovies) {
    await vi.waitFor(() => {
      expect(flowAddBulkSpy).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            queueName: "process-media-item",
            data: expect.objectContaining({
              mediaItem: expect.objectContaining({
                id: movie.id,
              }),
              step: "scrape",
            }),
          }),
        ]),
      );
    });
  }
});

it('enqueues a media item processor job in the "scrape" step for each partially completed media item', async ({
  spyOnAddBulk,
  actor,
  seeders: { seedPartiallyCompletedShow },
}) => {
  const flowAddBulkSpy = spyOnAddBulk().mockResolvedValue([]);

  const partiallyCompletedShows = await seedPartiallyCompletedShow(3);

  actor.start();

  await waitFor(actor, (state) => state.matches("Running"));

  for (const { show } of partiallyCompletedShows) {
    const incompleteItems = await show.getIncompleteItems();

    await vi.waitFor(() => {
      for (const incompleteItem of incompleteItems) {
        expect(flowAddBulkSpy).toHaveBeenCalledWith(
          expect.arrayContaining([
            expect.objectContaining({
              queueName: "process-media-item",
              data: expect.objectContaining({
                mediaItem: expect.objectContaining({
                  id: incompleteItem.id,
                }),
                step: "scrape",
                isRootItem: true,
              }),
            }),
          ]),
        );
      }
    });
  }
});

it('enqueues a media item processor job in the "download" step for each incomplete scraped media item', async ({
  spyOnAddBulk,
  actor,
  seeders: { seedScrapedMovie },
}) => {
  const flowAddBulkSpy = spyOnAddBulk().mockResolvedValue([]);

  const scrapedMovies = await seedScrapedMovie(3);

  actor.start();

  await waitFor(actor, (state) => state.matches("Running"));

  for (const { movie } of scrapedMovies) {
    await vi.waitFor(() => {
      expect(flowAddBulkSpy).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            queueName: "process-media-item",
            data: expect.objectContaining({
              mediaItem: expect.objectContaining({
                id: movie.id,
              }),
              step: "download",
            }),
          }),
        ]),
      );
    });
  }
});

it("goes on with the library after an episode that failed", async ({
  spyOnAddBulk,
  actor,
  em,
  seeders: { seedOngoingShow, seedIndexedMovie },
}) => {
  const flowAddBulkSpy = spyOnAddBulk().mockResolvedValue([]);
  const { episodes = [] } = await seedOngoingShow();
  const [failed, paused, waiting] = episodes.filter(
    ({ state }) => state !== "completed",
  );
  const { movie } = await seedIndexedMovie();

  expect.assert(failed && paused && waiting);

  await em.nativeUpdate(Episode, failed.id, { state: "failed" });
  await em.nativeUpdate(Episode, paused.id, { state: "paused" });
  await em.nativeUpdate(Episode, waiting.id, { state: "scraped" });

  em.clear();

  actor.start();

  await vi.waitFor(() => {
    expect(getEnqueuedSteps(flowAddBulkSpy)).toStrictEqual(
      new Map([
        [waiting.id, "download"],
        [movie.id, "scrape"],
      ]),
    );
  });
});

it("goes on with a season's episodes once the season itself is out of tries", async ({
  spyOnAddBulk,
  actor,
  em,
  seeders: { seedIndexedShow },
}) => {
  const flowAddBulkSpy = spyOnAddBulk().mockResolvedValue([]);
  const { seasons = [] } = await seedIndexedShow();
  const [failedSeason, pausedSeason, ...otherSeasons] = seasons;

  expect.assert(failedSeason && pausedSeason);

  const [failedEpisode, ...otherEpisodes] = failedSeason.episodes;

  expect.assert(failedEpisode);

  await em.nativeUpdate(Season, failedSeason.id, { state: "failed" });
  await em.nativeUpdate(Season, pausedSeason.id, { state: "paused" });
  await em.nativeUpdate(Episode, failedEpisode.id, { state: "failed" });

  em.clear();

  actor.start();

  await vi.waitFor(() => {
    expect(getEnqueuedSteps(flowAddBulkSpy)).toStrictEqual(
      new Map(
        [...otherEpisodes, ...otherSeasons].map(({ id }) => [id, "scrape"]),
      ),
    );
  });
});

it("goes on with the library after an item that can't be retried", async ({
  spyOnAddBulk,
  actor,
  seeders: { seedIndexedMovie },
}) => {
  const flowAddBulkSpy = spyOnAddBulk().mockResolvedValue([]);
  const errorSpy = vi.spyOn(logger, "error").mockReturnValue(logger);
  const [broken, ...others] = await seedIndexedMovie(3);
  const getMediaItemById = services.mediaItemService.getMediaItemById.bind(
    services.mediaItemService,
  );

  expect.assert(broken);

  vi.spyOn(services.mediaItemService, "getMediaItemById").mockImplementation(
    async (id) => {
      if (id === broken.movie.id) {
        throw new Error("It's gone");
      }

      return getMediaItemById(id);
    },
  );

  actor.start();

  await vi.waitFor(() => {
    expect(getEnqueuedSteps(flowAddBulkSpy)).toStrictEqual(
      new Map(others.map(({ movie }) => [movie.id, "scrape"])),
    );
  });

  expect(errorSpy).toHaveBeenCalledWith(
    `Error retrying ${broken.movie.fullTitle}`,
    { err: new Error("It's gone") },
  );
});

it("schedules a retry library event at the configured interval", async ({
  actor,
}) => {
  vi.useFakeTimers();

  actor.start();

  let retryLibraryCalls = 0;

  actor.system.inspect((event) => {
    if (
      event.type === "@xstate.event" &&
      event.event.type.endsWith("done.actor.retryLibrary")
    ) {
      retryLibraryCalls += 1;
    }
  });

  await waitFor(actor, (state) => state.matches("Running"));

  vi.advanceTimersByTime(
    getRuntimeSettings().general.scheduling.retryLibraryIntervalSeconds * 1000 +
      1000,
  );

  await vi.waitFor(() => {
    expect(retryLibraryCalls).toBe(2);
  });
});
