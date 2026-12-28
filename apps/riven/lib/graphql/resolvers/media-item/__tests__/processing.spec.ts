import { Episode, MediaEntry, Movie } from "@repo/util-plugin-sdk/dto/entities";

import { gql } from "@apollo/client";
import { Duration } from "luxon";
import { expect, vi } from "vitest";

import { it } from "#__tests__/test-context.ts";
import { pubSub } from "#graphql/pubsub.ts";
import { enqueueProcessMediaItem } from "#message-queue/flows/process-media-item/enqueue-process-media-item.ts";
import { createQueue } from "#message-queue/utilities/create-queue.ts";

import type {
  MediaItemResolverSpecGetProcessingQuery,
  MediaItemResolverSpecGetProcessingQueryVariables,
  MediaItemResolverSpecPauseMutation,
  MediaItemResolverSpecPauseMutationVariables,
  MediaItemResolverSpecResetMutation,
  MediaItemResolverSpecResetMutationVariables,
  MediaItemResolverSpecResumeMutation,
  MediaItemResolverSpecResumeMutationVariables,
} from "./processing.spec.typegen.ts";
import type { TypedDocumentNode } from "@apollo/client";

const GET_PROCESSING: TypedDocumentNode<
  MediaItemResolverSpecGetProcessingQuery,
  MediaItemResolverSpecGetProcessingQueryVariables
> = gql`
  query MediaItemResolverSpecGetProcessing($id: ID!) {
    mediaItemById(id: $id) {
      ... on MediaItem {
        processorJobId
        nextScrapeAttemptAt
      }
    }
  }
`;

const RESET_MEDIA_ITEM: TypedDocumentNode<
  MediaItemResolverSpecResetMutation,
  MediaItemResolverSpecResetMutationVariables
> = gql`
  mutation MediaItemResolverSpecReset($mediaItemId: ID!) {
    resetMediaItem(mediaItemId: $mediaItemId) {
      ... on MediaItem {
        id
      }
    }
  }
`;

const PAUSE_MEDIA_ITEM: TypedDocumentNode<
  MediaItemResolverSpecPauseMutation,
  MediaItemResolverSpecPauseMutationVariables
> = gql`
  mutation MediaItemResolverSpecPause($mediaItemId: ID!) {
    pauseMediaItem(mediaItemId: $mediaItemId) {
      ... on MediaItem {
        id
        state
      }
    }
  }
`;

const RESUME_MEDIA_ITEM: TypedDocumentNode<
  MediaItemResolverSpecResumeMutation,
  MediaItemResolverSpecResumeMutationVariables
> = gql`
  mutation MediaItemResolverSpecResume($mediaItemId: ID!) {
    resumeMediaItem(mediaItemId: $mediaItemId) {
      ... on MediaItem {
        id
        state
      }
    }
  }
`;

it("resetMediaItem removes the item's streams and files and enqueues it for processing", async ({
  em,
  gqlContext,
  gqlServer,
  completedMovieContext: { completedMovie },
}) => {
  createQueue("process-media-item");

  const { body } = await gqlServer.executeOperation<
    MediaItemResolverSpecResetMutation,
    MediaItemResolverSpecResetMutationVariables
  >(
    {
      query: RESET_MEDIA_ITEM,
      variables: { mediaItemId: completedMovie.id },
    },
    { contextValue: gqlContext },
  );

  expect.assert(body.kind === "single");
  expect(body.singleResult.errors).toBeUndefined();
  expect(body.singleResult.data?.resetMediaItem).toStrictEqual([
    expect.objectContaining({ id: completedMovie.id }),
  ]);

  const fork = em.fork();
  const movie = await fork.findOneOrFail(Movie, completedMovie.id, {
    populate: ["streams"],
  });

  expect(movie.activeStream).toBeNull();
  expect(movie.streams).toHaveLength(0);

  await expect(
    fork.count(MediaEntry, { mediaItem: completedMovie.id }),
  ).resolves.toBe(0);

  const { body: processingBody } = await gqlServer.executeOperation<
    MediaItemResolverSpecGetProcessingQuery,
    MediaItemResolverSpecGetProcessingQueryVariables
  >(
    { query: GET_PROCESSING, variables: { id: completedMovie.id } },
    { contextValue: gqlContext },
  );

  expect.assert(processingBody.kind === "single");
  expect(processingBody.singleResult.errors).toBeUndefined();
  expect(processingBody.singleResult.data?.mediaItemById).toMatchObject({
    processorJobId: expect.any(String),
  });
});

it("pauseMediaItem has Riven leave an item alone, and stops what it was doing for it", async ({
  em,
  gqlContext,
  gqlServer,
  scrapedMovieContext: { scrapedMovie },
}) => {
  const queue = createQueue("process-media-item");
  const publishSpy = vi.spyOn(pubSub, "publish");

  await enqueueProcessMediaItem({ id: scrapedMovie.id });

  await expect(
    queue.getDeduplicationJobId(`process-movie-${scrapedMovie.id}`),
  ).resolves.toStrictEqual(expect.any(String));

  const { body } = await gqlServer.executeOperation<
    MediaItemResolverSpecPauseMutation,
    MediaItemResolverSpecPauseMutationVariables
  >(
    {
      query: PAUSE_MEDIA_ITEM,
      variables: { mediaItemId: scrapedMovie.id },
    },
    { contextValue: gqlContext },
  );

  expect.assert(body.kind === "single");
  expect(body.singleResult.errors).toBeUndefined();
  expect(body.singleResult.data?.pauseMediaItem).toMatchObject({
    id: scrapedMovie.id,
    state: "paused",
  });

  const movie = await em
    .fork()
    .findOneOrFail(Movie, scrapedMovie.id, { populate: ["itemRequest"] });

  expect(movie.state).toBe("paused");
  expect(movie.itemRequest.getProperty("state")).toBe("paused");

  await expect(
    queue.getDeduplicationJobId(`process-movie-${scrapedMovie.id}`),
  ).resolves.toBeNull();

  // Its page refreshes, to offer Resume
  expect(publishSpy).toHaveBeenCalledWith(
    "ITEM_REQUEST_CHANGED",
    `tmdb:${scrapedMovie.tmdbId}`,
    scrapedMovie.itemRequest.id,
  );
});

it("pauseMediaItem refuses an item Riven isn't after", async ({
  gqlContext,
  gqlServer,
  completedMovieContext: { completedMovie },
}) => {
  const { body } = await gqlServer.executeOperation<
    MediaItemResolverSpecPauseMutation,
    MediaItemResolverSpecPauseMutationVariables
  >(
    {
      query: PAUSE_MEDIA_ITEM,
      variables: { mediaItemId: completedMovie.id },
    },
    { contextValue: gqlContext },
  );

  expect.assert(body.kind === "single");
  expect(body.singleResult.errors?.[0]?.message).toBe(
    `${completedMovie.fullTitle} is completed, so there's nothing to pause`,
  );
});

it("resumeMediaItem gets only what an airing show is missing, and looks it up again for new episodes", async ({
  em,
  gqlContext,
  gqlServer,
  seeders: { seedOngoingShow },
  services: { mediaItemService },
}) => {
  const itemQueue = createQueue("process-media-item");
  const requestQueue = createQueue("process-item-request");
  const { show } = await seedOngoingShow();
  const missingEpisode = await em.findOneOrFail(Episode, {
    show,
    state: "indexed",
  });

  await mediaItemService.pauseMediaItem(show.id);

  const { body } = await gqlServer.executeOperation<
    MediaItemResolverSpecResumeMutation,
    MediaItemResolverSpecResumeMutationVariables
  >(
    {
      query: RESUME_MEDIA_ITEM,
      variables: { mediaItemId: show.id },
    },
    { contextValue: gqlContext },
  );

  expect.assert(body.kind === "single");
  expect(body.singleResult.errors).toBeUndefined();
  expect(body.singleResult.data?.resumeMediaItem).toMatchObject({
    id: show.id,
    state: "partially_completed",
  });

  await expect(
    itemQueue.getDeduplicationJobId(`process-episode-${missingEpisode.id}`),
  ).resolves.toStrictEqual(expect.any(String));
  await expect(
    itemQueue.getDeduplicationJobId(`process-show-${show.id}`),
  ).resolves.toBeNull();
  await expect(
    requestQueue.getDeduplicationJobId(
      `process-item-request-${show.itemRequest.id}`,
    ),
  ).resolves.toStrictEqual(expect.any(String));
});

it("resumeMediaItem hands a paused item back to Riven and enqueues it for processing", async ({
  em,
  gqlContext,
  gqlServer,
  services: { mediaItemService },
  indexedMovieContext: { indexedMovie },
}) => {
  createQueue("process-media-item");

  await mediaItemService.pauseIndexedItem(indexedMovie.id);

  const { body } = await gqlServer.executeOperation<
    MediaItemResolverSpecResumeMutation,
    MediaItemResolverSpecResumeMutationVariables
  >(
    {
      query: RESUME_MEDIA_ITEM,
      variables: { mediaItemId: indexedMovie.id },
    },
    { contextValue: gqlContext },
  );

  expect.assert(body.kind === "single");
  expect(body.singleResult.errors).toBeUndefined();
  expect(body.singleResult.data?.resumeMediaItem).toMatchObject({
    id: indexedMovie.id,
    state: "indexed",
  });

  await expect(
    em.fork().findOneOrFail(Movie, indexedMovie.id),
  ).resolves.toHaveProperty("state", "indexed");

  const { body: processingBody } = await gqlServer.executeOperation<
    MediaItemResolverSpecGetProcessingQuery,
    MediaItemResolverSpecGetProcessingQueryVariables
  >(
    { query: GET_PROCESSING, variables: { id: indexedMovie.id } },
    { contextValue: gqlContext },
  );

  expect.assert(processingBody.kind === "single");
  expect(processingBody.singleResult.data?.mediaItemById).toMatchObject({
    processorJobId: expect.any(String),
  });
});

it("resumeMediaItem refuses an item that isn't paused", async ({
  gqlContext,
  gqlServer,
  indexedMovieContext: { indexedMovie },
}) => {
  const { body } = await gqlServer.executeOperation<
    MediaItemResolverSpecResumeMutation,
    MediaItemResolverSpecResumeMutationVariables
  >(
    {
      query: RESUME_MEDIA_ITEM,
      variables: { mediaItemId: indexedMovie.id },
    },
    { contextValue: gqlContext },
  );

  expect.assert(body.kind === "single");
  expect(body.singleResult.errors?.[0]?.message).toBe(
    `${indexedMovie.fullTitle} isn't paused`,
  );
});

it("processing fields are empty when the item is not being processed", async ({
  gqlContext,
  gqlServer,
  indexedMovieContext: { indexedMovie },
}) => {
  createQueue("process-media-item");

  const { body } = await gqlServer.executeOperation<
    MediaItemResolverSpecGetProcessingQuery,
    MediaItemResolverSpecGetProcessingQueryVariables
  >(
    { query: GET_PROCESSING, variables: { id: indexedMovie.id } },
    { contextValue: gqlContext },
  );

  expect.assert(body.kind === "single");
  expect(body.singleResult.errors).toBeUndefined();
  expect({ ...body.singleResult.data?.mediaItemById }).toStrictEqual({
    processorJobId: null,
    nextScrapeAttemptAt: null,
  });
});

it("processing fields resolve the processor job and when its scrape job is next attempted", async ({
  gqlContext,
  gqlServer,
  indexedMovieContext: { indexedMovie },
}) => {
  createQueue("process-media-item");
  createQueue("scrape-item");

  const { flow } = await import("#message-queue/flows/producer.ts");
  const delay = Duration.fromObject({ hours: 2 }).toMillis();

  const { job, children } = await flow.add({
    name: "process",
    queueName: "process-media-item",
    opts: {
      deduplication: { id: `process-movie-${indexedMovie.id}` },
    },
    children: [{ name: "scrape", queueName: "scrape-item", opts: { delay } }],
  });

  const [scrapeJob] = children ?? [];

  expect.assert(scrapeJob);

  const { body } = await gqlServer.executeOperation<
    MediaItemResolverSpecGetProcessingQuery,
    MediaItemResolverSpecGetProcessingQueryVariables
  >(
    { query: GET_PROCESSING, variables: { id: indexedMovie.id } },
    { contextValue: gqlContext },
  );

  expect.assert(body.kind === "single");
  expect(body.singleResult.errors).toBeUndefined();
  expect({ ...body.singleResult.data?.mediaItemById }).toStrictEqual({
    processorJobId: job.id,
    nextScrapeAttemptAt: new Date(
      scrapeJob.job.timestamp + delay,
    ).toISOString(),
  });
});
