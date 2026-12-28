import { MediaEntry } from "@repo/util-plugin-sdk/dto/entities";

import { gql } from "@apollo/client";
import { expect } from "vitest";

import { it as baseIt } from "#__tests__/test-context.ts";

import type {
  BrowsingSpecMediaItemsByExternalIdsQuery,
  BrowsingSpecMediaItemsByExternalIdsQueryVariables,
  BrowsingSpecRecentlyAddedQuery,
  BrowsingSpecRecentlyAddedQueryVariables,
} from "./browsing.spec.typegen.ts";
import type { TypedDocumentNode } from "@apollo/client";
import type { EntityManager } from "@mikro-orm/core";
import type { MediaItem } from "@repo/util-plugin-sdk/dto/entities";

const RECENTLY_ADDED: TypedDocumentNode<
  BrowsingSpecRecentlyAddedQuery,
  BrowsingSpecRecentlyAddedQueryVariables
> = gql`
  query BrowsingSpecRecentlyAdded($limit: Int) {
    recentlyAdded(limit: $limit) {
      ... on MediaItem {
        id
      }
    }
  }
`;

const MEDIA_ITEMS_BY_EXTERNAL_IDS: TypedDocumentNode<
  BrowsingSpecMediaItemsByExternalIdsQuery,
  BrowsingSpecMediaItemsByExternalIdsQueryVariables
> = gql`
  query BrowsingSpecMediaItemsByExternalIds(
    $items: [MediaItemExternalIdInput!]!
  ) {
    mediaItemsByExternalIds(items: $items) {
      ... on MediaItem {
        id
        state
        primaryExternalId
      }
    }
  }
`;

const it = baseIt
  .extend(
    "getRecentlyAdded",
    ({ gqlContext, gqlServer }) =>
      async (variables: BrowsingSpecRecentlyAddedQueryVariables = {}) => {
        const { body } = await gqlServer.executeOperation<
          BrowsingSpecRecentlyAddedQuery,
          BrowsingSpecRecentlyAddedQueryVariables
        >({ query: RECENTLY_ADDED, variables }, { contextValue: gqlContext });

        expect.assert(body.kind === "single");

        return body.singleResult;
      },
  )
  .extend(
    "getMediaItemsByExternalIds",
    ({ gqlContext, gqlServer }) =>
      async (
        items: BrowsingSpecMediaItemsByExternalIdsQueryVariables["items"],
      ) => {
        const { body } = await gqlServer.executeOperation<
          BrowsingSpecMediaItemsByExternalIdsQuery,
          BrowsingSpecMediaItemsByExternalIdsQueryVariables
        >(
          { query: MEDIA_ITEMS_BY_EXTERNAL_IDS, variables: { items } },
          { contextValue: gqlContext },
        );

        expect.assert(body.kind === "single");

        return body.singleResult;
      },
  );

/**
 * Dates the files of `mediaItems` as if they arrived on `date`.
 */
async function setFilesArrivedOn(
  em: EntityManager,
  mediaItems: MediaItem[],
  date: string,
) {
  const entries = await em.find(MediaEntry, {
    mediaItem: { $in: mediaItems.map(({ id }) => id) },
  });

  for (const entry of entries) {
    entry.createdAt = new Date(date);
  }

  await em.flush();
}

it("lists completed movies and shows by when their newest file arrived", async ({
  em,
  getRecentlyAdded,
  seeders: { seedCompletedMovie, seedCompletedShow },
}) => {
  const [olderMovie, newerMovie] = await seedCompletedMovie(2);
  const { show, episodes = [] } = await seedCompletedShow();

  expect.assert(newerMovie);

  await setFilesArrivedOn(em, [olderMovie.movie], "2026-01-01");
  await setFilesArrivedOn(em, [newerMovie.movie], "2026-02-01");
  await setFilesArrivedOn(em, episodes, "2026-03-01");

  const { data, errors } = await getRecentlyAdded();

  expect(errors).toBeUndefined();
  expect(data?.recentlyAdded.map(({ id }) => id)).toStrictEqual([
    show.id,
    newerMovie.movie.id,
    olderMovie.movie.id,
  ]);
});

it("leaves out items without files to play", async ({
  getRecentlyAdded,
  seeders: { seedCompletedMovie, seedIndexedMovie, seedScrapedShow },
}) => {
  const { movie } = await seedCompletedMovie();

  await seedIndexedMovie();
  await seedScrapedShow();

  const { data } = await getRecentlyAdded();

  expect(data?.recentlyAdded.map(({ id }) => id)).toStrictEqual([movie.id]);
});

it("stops at the limit", async ({
  getRecentlyAdded,
  seeders: { seedCompletedMovie },
}) => {
  await seedCompletedMovie(3);

  const { data } = await getRecentlyAdded({ limit: 2 });

  expect(data?.recentlyAdded).toHaveLength(2);
});

it("rejects a limit above 50", async ({ getRecentlyAdded }) => {
  const { data, errors } = await getRecentlyAdded({ limit: 51 });

  expect(errors).toHaveLength(1);
  expect(data).toBeNull();
});

it("finds movies by their TMDB ID and shows by their TVDB ID", async ({
  getMediaItemsByExternalIds,
  completedMovieContext: { completedMovie },
  completedShowContext: { completedShow },
}) => {
  expect.assert(completedMovie.tmdbId);
  expect.assert(completedShow.tvdbId);

  const { data, errors } = await getMediaItemsByExternalIds([
    { id: completedMovie.tmdbId, type: "movie" },
    { id: completedShow.tvdbId, type: "show" },
    { id: "not-in-the-library", type: "movie" },
  ]);

  expect(errors).toBeUndefined();
  // Results are built from null-prototype objects, so they're cloned to compare them strictly
  expect(structuredClone(data?.mediaItemsByExternalIds)).toStrictEqual([
    {
      id: completedMovie.id,
      state: "completed",
      primaryExternalId: completedMovie.tmdbId,
    },
    {
      id: completedShow.id,
      state: "completed",
      primaryExternalId: completedShow.tvdbId,
    },
  ]);
});

it("doesn't look a movie up by a show's ID", async ({
  getMediaItemsByExternalIds,
  completedShowContext: { completedShow },
}) => {
  expect.assert(completedShow.tvdbId);

  const { data } = await getMediaItemsByExternalIds([
    { id: completedShow.tvdbId, type: "movie" },
  ]);

  expect(data?.mediaItemsByExternalIds).toStrictEqual([]);
});

it("lists a paused show with the files it has", async ({
  getRecentlyAdded,
  seeders: { seedOngoingShow },
  services: { mediaItemService },
}) => {
  const { show } = await seedOngoingShow();

  await mediaItemService.pauseMediaItem(show.id);

  const { data } = await getRecentlyAdded();

  expect(data?.recentlyAdded.map(({ id }) => id)).toStrictEqual([show.id]);
});
