import { faker } from "@faker-js/faker";
import { HttpResponse } from "msw/http";

import { REMOVE_LIBRARY_ITEMS } from "#app/(protected)/library/_mutations/remove-library-items.mutation.ts";
import { RESET_LIBRARY_ITEMS } from "#app/(protected)/library/_mutations/reset-library-items.mutation.ts";
import { RETRY_LIBRARY_ITEMS } from "#app/(protected)/library/_mutations/retry-library-items.mutation.ts";
import { GET_LIBRARY_ITEM_IDS } from "#app/(protected)/library/_queries/get-library-item-ids.query.ts";
import { GET_LIBRARY_ITEMS } from "#app/(protected)/library/_queries/get-library-items.query.ts";
import { api } from "#mocks/graphql.ts";

import type { GetLibraryItemsQuery } from "#app/(protected)/library/_queries/get-library-items.query.typegen.ts";
import type { MediaItemSort } from "#app/_types/__generated__/graphql.ts";

type LibraryItem = GetLibraryItemsQuery["mediaItems"]["items"][number];

export const libraryItems = [
  {
    __typename: "Movie",
    id: "1",
    type: "movie",
    title: "John Wick: Chapter 4",
    releaseDate: "2023-03-24",
    year: 2023,
    posterUrl: faker.image.urlPicsumPhotos({ width: 200, height: 300 }),
    state: "completed",
    primaryExternalId: "tmdb-12345",
  },
  {
    __typename: "Show",
    id: "2",
    type: "show",
    title: "Arcane",
    releaseDate: "2024-01-01",
    year: 2024,
    posterUrl: faker.image.urlPicsumPhotos({ width: 200, height: 300 }),
    state: "indexed",
    primaryExternalId: "tvdb-12345",
  },
] as const satisfies LibraryItem[];

interface LibraryFilter {
  search?: string | null | undefined;
  type?: LibraryItem["type"] | LibraryItem["type"][] | null | undefined;
  state?: LibraryItem["state"] | LibraryItem["state"][] | null | undefined;
}

/**
 * Checks whether a value passes a GraphQL list filter, where an omitted filter matches everything.
 */
const matchesFilter = <T>(filter: T | T[] | null | undefined, value: T) =>
  filter == null || [filter].flat().includes(value);

const matches = (item: LibraryItem, { search, type, state }: LibraryFilter) =>
  (!search || item.title.toLowerCase().includes(search.toLowerCase())) &&
  matchesFilter(type, item.type) &&
  matchesFilter(state, item.state);

/** Orders items as Riven does. The items given last were added last. */
const sortItems = (items: LibraryItem[], sort: MediaItemSort) => {
  switch (sort) {
    case "title": {
      return items.toSorted((a, b) => a.title.localeCompare(b.title));
    }
    case "recently_added": {
      return items.toReversed();
    }
    case "release_date": {
      return items.toSorted((a, b) =>
        (b.releaseDate ?? "").localeCompare(a.releaseDate ?? ""),
      );
    }
  }
};

/**
 * Mocks the library: it searches, filters and orders the given items, and
 * retries, resets and removes them, as Riven does.
 */
export const createLibraryHandlers = (
  items: readonly LibraryItem[] = libraryItems,
) => {
  let library = [...items];

  /** Changes the items an action is for, and reports on it as Riven does. */
  const act = (
    ids: string | string[],
    change: (item: LibraryItem) => LibraryItem | string | null,
  ) => {
    const succeeded: string[] = [];
    const failed: {
      __typename: "MediaItemBatchFailure";
      id: string;
      reason: string;
    }[] = [];

    library = library.flatMap((item) => {
      if (![ids].flat().includes(item.id)) {
        return [item];
      }

      const changedItem = change(item);

      if (typeof changedItem === "string") {
        failed.push({
          __typename: "MediaItemBatchFailure",
          id: item.id,
          reason: changedItem,
        });

        return [item];
      }

      succeeded.push(item.id);

      return changedItem ? [changedItem] : [];
    });

    return { __typename: "MediaItemBatchResult", succeeded, failed } as const;
  };

  return [
    api.query(GET_LIBRARY_ITEMS, ({ variables }) => {
      const matchingItems = sortItems(
        library.filter((item) => matches(item, variables)),
        variables.sort ?? "title",
      );

      return HttpResponse.json({
        data: {
          mediaItems: {
            __typename: "MediaItemCursor",
            hasNextPage: false,
            hasPrevPage: false,
            totalCount: matchingItems.length,
            endCursor: null,
            items: matchingItems,
          },
        },
      });
    }),
    api.query(GET_LIBRARY_ITEM_IDS, ({ variables }) =>
      HttpResponse.json({
        data: {
          mediaItemIds: library
            .filter((item) => matches(item, variables))
            .map(({ id }) => id),
        },
      }),
    ),
    api.mutation(RETRY_LIBRARY_ITEMS, ({ variables: { mediaItemIds } }) =>
      HttpResponse.json({
        data: {
          retryMediaItems: act(mediaItemIds, (item) =>
            item.state === "completed"
              ? "Nothing is missing"
              : { ...item, state: "indexed" },
          ),
        },
      }),
    ),
    api.mutation(RESET_LIBRARY_ITEMS, ({ variables: { mediaItemIds } }) =>
      HttpResponse.json({
        data: {
          resetMediaItems: act(mediaItemIds, (item) => ({
            ...item,
            state: "indexed",
          })),
        },
      }),
    ),
    api.mutation(REMOVE_LIBRARY_ITEMS, ({ variables: { mediaItemIds } }) =>
      HttpResponse.json({
        data: { removeMediaItems: act(mediaItemIds, () => null) },
      }),
    ),
  ];
};
