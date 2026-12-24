import {
  ItemRequest,
  MediaItem,
  Movie,
} from "@repo/util-plugin-sdk/dto/entities";

import { gql } from "@apollo/client";
import { randomUUID } from "node:crypto";
import { expect, vi } from "vitest";

import { it as baseIt } from "#__tests__/test-context.ts";
import { mediaItemActionPermissions } from "#graphql/auth/media-item-action-permissions.ts";
import { createQueue } from "#message-queue/utilities/create-queue.ts";

import type {
  MediaItemResolverSpecListIdsQuery,
  MediaItemResolverSpecListIdsQueryVariables,
  MediaItemResolverSpecListSortedQuery,
  MediaItemResolverSpecListSortedQueryVariables,
  MediaItemResolverSpecRemoveManyMutation,
  MediaItemResolverSpecRemoveManyMutationVariables,
  MediaItemResolverSpecResetManyMutation,
  MediaItemResolverSpecResetManyMutationVariables,
  MediaItemResolverSpecRetryMutation,
  MediaItemResolverSpecRetryMutationVariables,
  MediaItemResolverSpecRetryManyMutation,
  MediaItemResolverSpecRetryManyMutationVariables,
} from "./retry-and-batches.spec.typegen.ts";
import type { TypedDocumentNode } from "@apollo/client";
import type { UUID } from "node:crypto";

const RETRY: TypedDocumentNode<
  MediaItemResolverSpecRetryMutation,
  MediaItemResolverSpecRetryMutationVariables
> = gql`
  mutation MediaItemResolverSpecRetry($mediaItemId: ID!) {
    retryMediaItem(mediaItemId: $mediaItemId) {
      ... on MediaItem {
        id
        state
      }
    }
  }
`;

const RETRY_MANY: TypedDocumentNode<
  MediaItemResolverSpecRetryManyMutation,
  MediaItemResolverSpecRetryManyMutationVariables
> = gql`
  mutation MediaItemResolverSpecRetryMany($mediaItemIds: [ID!]!) {
    retryMediaItems(mediaItemIds: $mediaItemIds) {
      succeeded
      failed {
        id
        reason
      }
    }
  }
`;

const RESET_MANY: TypedDocumentNode<
  MediaItemResolverSpecResetManyMutation,
  MediaItemResolverSpecResetManyMutationVariables
> = gql`
  mutation MediaItemResolverSpecResetMany($mediaItemIds: [ID!]!) {
    resetMediaItems(mediaItemIds: $mediaItemIds) {
      succeeded
      failed {
        id
        reason
      }
    }
  }
`;

const REMOVE_MANY: TypedDocumentNode<
  MediaItemResolverSpecRemoveManyMutation,
  MediaItemResolverSpecRemoveManyMutationVariables
> = gql`
  mutation MediaItemResolverSpecRemoveMany($mediaItemIds: [ID!]!) {
    removeMediaItems(mediaItemIds: $mediaItemIds) {
      succeeded
      failed {
        id
        reason
      }
    }
  }
`;

const LIST_IDS: TypedDocumentNode<
  MediaItemResolverSpecListIdsQuery,
  MediaItemResolverSpecListIdsQueryVariables
> = gql`
  query MediaItemResolverSpecListIds(
    $search: String
    $type: [MediaItemType!]
    $state: [MediaItemState!]
  ) {
    mediaItemIds(search: $search, type: $type, state: $state)
  }
`;

const LIST_SORTED: TypedDocumentNode<
  MediaItemResolverSpecListSortedQuery,
  MediaItemResolverSpecListSortedQueryVariables
> = gql`
  query MediaItemResolverSpecListSorted($sort: MediaItemSort!, $after: String) {
    mediaItems(sort: $sort, itemsPerPage: 1, after: $after) {
      totalCount
      hasNextPage
      endCursor
      items {
        ... on MediaItem {
          id
        }
      }
    }
  }
`;

const it = baseIt
  .extend("manager", ({ userWith }) =>
    userWith({ item: ["retry", "reset", "delete"] }),
  )
  .extend("giveUpOn", ({ em }) => async (id: UUID) => {
    await em.nativeUpdate(
      MediaItem,
      { id },
      { state: "failed", failedScrapeAttempts: 10 },
    );
  });

it.beforeEach(() => {
  createQueue("process-item-request");
  createQueue("process-media-item");
});

it("starts on an item again right away, instead of when its next try was due", async ({
  giveUpOn,
  gqlExecuteAs,
  indexedMovieContext: { indexedMovie },
  manager,
}) => {
  const queue = createQueue("process-media-item");
  const waitingJob = await queue.add(
    "Process",
    {},
    { deduplication: { id: `process-movie-${indexedMovie.id}` } },
  );

  expect.assert(waitingJob.id);

  await giveUpOn(indexedMovie.id);

  await expect(
    gqlExecuteAs(manager, RETRY, { mediaItemId: indexedMovie.id }),
  ).resolves.toStrictEqual({
    data: { retryMediaItem: { id: indexedMovie.id, state: "indexed" } },
    errors: [],
  });

  await expect(queue.getJob(waitingJob.id)).resolves.toBeUndefined();

  const jobId = await queue.getDeduplicationJobId(
    `process-movie-${indexedMovie.id}`,
  );

  expect.assert(jobId);

  // On its own, so it gets every try rather than the one of a show's episode
  await expect(queue.getJob(jobId)).resolves.toHaveProperty(
    "data",
    expect.objectContaining({ isRootItem: true, step: "scrape" }),
  );
});

it("retries many items, and says which ones had nothing to retry", async ({
  completedMovieContext: { completedMovie },
  giveUpOn,
  gqlExecuteAs,
  manager,
  seeders: { seedIndexedMovie, seedUnreleasedMovie },
}) => {
  const movies = await seedIndexedMovie(2);
  const { movie: unreleasedMovie } = await seedUnreleasedMovie();
  const ids = movies.map(({ movie }) => movie.id);
  const missingId = randomUUID();

  for (const id of ids) {
    await giveUpOn(id);
  }

  const { data, errors } = await gqlExecuteAs(manager, RETRY_MANY, {
    mediaItemIds: [...ids, completedMovie.id, unreleasedMovie.id, missingId],
  });

  expect(errors).toStrictEqual([]);
  expect(data?.retryMediaItems).toStrictEqual({
    succeeded: ids,
    failed: [
      { id: completedMovie.id, reason: "Nothing is missing" },
      { id: unreleasedMovie.id, reason: "It isn't out yet" },
      { id: missingId, reason: expect.stringContaining("not found") },
    ],
  });
});

it("resets many items", async ({
  em,
  gqlExecuteAs,
  manager,
  seeders: { seedCompletedMovie },
}) => {
  const movies = await seedCompletedMovie(2);
  const ids = movies.map(({ movie }) => movie.id);

  const { data } = await gqlExecuteAs(manager, RESET_MANY, {
    mediaItemIds: ids,
  });

  expect(data?.resetMediaItems).toStrictEqual({ succeeded: ids, failed: [] });

  const resetMovies = await em.fork().find(Movie, { id: { $in: ids } });

  expect(resetMovies.map(({ state }) => state)).toStrictEqual([
    "indexed",
    "indexed",
  ]);
});

it("removes many movies and shows with their requests, but not a part of a show", async ({
  completedMovieContext: { completedMovie },
  completedShowContext: {
    completedShow,
    seasons: [season],
  },
  em,
  gqlExecuteAs,
  indexedMovieContext: { indexedMovie },
  manager,
}) => {
  expect.assert(season);

  const { data } = await gqlExecuteAs(manager, REMOVE_MANY, {
    mediaItemIds: [season.id, completedMovie.id, completedShow.id],
  });

  expect(data?.removeMediaItems).toStrictEqual({
    succeeded: [completedMovie.id, completedShow.id],
    failed: [
      { id: season.id, reason: "Only a whole movie or show can be removed" },
    ],
  });

  const fork = em.fork();

  await expect(fork.find(MediaItem, {})).resolves.toStrictEqual([
    expect.objectContaining({ id: indexedMovie.id }),
  ]);
  await expect(fork.find(ItemRequest, {})).resolves.toStrictEqual([
    expect.objectContaining({ id: indexedMovie.itemRequest.id }),
  ]);
});

it("carries on with the rest when one fails halfway", async ({
  em,
  gqlExecuteAs,
  manager,
  seeders: { seedCompletedMovie },
  services: { itemRequestService },
}) => {
  const movies = await seedCompletedMovie(3);
  const [first, second, third] = movies.map(({ movie }) => movie.id);

  expect.assert(first && second && third);

  vi.spyOn(itemRequestService, "removeItemRequest").mockRejectedValueOnce(
    new Error("The database is busy"),
  );

  const { data } = await gqlExecuteAs(manager, REMOVE_MANY, {
    mediaItemIds: [first, second, third],
  });

  expect(data?.removeMediaItems).toStrictEqual({
    succeeded: [second, third],
    failed: [{ id: first, reason: "The database is busy" }],
  });

  await expect(em.fork().count(Movie, {})).resolves.toBe(1);
});

it("refuses more than 50 items at once", async ({ gqlExecuteAs, manager }) => {
  const { data, errors } = await gqlExecuteAs(manager, RETRY_MANY, {
    mediaItemIds: Array.from({ length: 51 }, () => randomUUID()),
  });

  expect(data).toBeNull();
  expect(errors).toStrictEqual([
    expect.objectContaining({ path: "retryMediaItems" }),
  ]);
});

it.for<
  [
    mutation: TypedDocumentNode<unknown, { mediaItemIds: UUID[] }>,
    action: "retry" | "reset" | "delete",
  ]
>([
  [RETRY_MANY, "retry"],
  [RESET_MANY, "reset"],
  [REMOVE_MANY, "delete"],
])(
  "needs the permission of the action it does to many items ($1)",
  async ([mutation, action], { gqlExecuteAs, userWithout }) => {
    const { data, errors } = await gqlExecuteAs(
      userWithout(mediaItemActionPermissions[action]),
      mutation,
      { mediaItemIds: [] },
    );

    expect(data).toBeNull();
    expect(errors).toStrictEqual([
      expect.objectContaining({ code: "UNAUTHORIZED" }),
    ]);
  },
);

it("lists the IDs of what matches", async ({
  completedMovieContext: { completedMovie },
  gqlExecuteAs,
  indexedMovieContext: { indexedMovie },
  manager,
}) => {
  const { data } = await gqlExecuteAs(manager, LIST_IDS, {
    state: ["completed"],
  });

  expect(data?.mediaItemIds).toStrictEqual([completedMovie.id]);

  const { data: all } = await gqlExecuteAs(manager, LIST_IDS, {});

  expect(all?.mediaItemIds.toSorted()).toStrictEqual(
    [completedMovie.id, indexedMovie.id].toSorted(),
  );
});

it("lists the library in the order that's asked for", async ({
  em,
  gqlExecuteAs,
  manager,
  seeders: { seedIndexedMovie },
}) => {
  const [{ movie: older }, newerContext] = await seedIndexedMovie(2);

  expect.assert(newerContext);

  const { movie: newer } = newerContext;

  await em.nativeUpdate(
    Movie,
    { id: older.id },
    { releaseDate: new Date("2020-01-01"), createdAt: new Date("2026-02-01") },
  );
  await em.nativeUpdate(
    Movie,
    { id: newer.id },
    { releaseDate: new Date("2024-01-01"), createdAt: new Date("2026-01-01") },
  );

  const { data: byRelease } = await gqlExecuteAs(manager, LIST_SORTED, {
    sort: "release_date",
  });

  expect(byRelease?.mediaItems).toMatchObject({
    totalCount: 2,
    hasNextPage: true,
    items: [{ id: newer.id }],
  });

  const { data: nextPage } = await gqlExecuteAs(manager, LIST_SORTED, {
    sort: "release_date",
    after: byRelease?.mediaItems.endCursor ?? null,
  });

  expect(nextPage?.mediaItems).toMatchObject({
    hasNextPage: false,
    items: [{ id: older.id }],
  });

  const { data: byAdded } = await gqlExecuteAs(manager, LIST_SORTED, {
    sort: "recently_added",
  });

  expect(byAdded?.mediaItems.items).toStrictEqual([{ id: older.id }]);
});
