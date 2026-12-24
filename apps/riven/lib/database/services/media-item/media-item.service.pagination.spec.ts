import { describe, expect } from "vitest";

import { it } from "#__tests__/test-context.ts";

import type { MediaItem } from "@repo/util-plugin-sdk/dto/entities";

function sortByTitleAndState(items: { fullTitle: string; state: string }[]) {
  return items.toSorted((a, b) => {
    if (a.fullTitle < b.fullTitle) {
      return -1;
    }

    if (a.fullTitle > b.fullTitle) {
      return 1;
    }

    if (a.state < b.state) {
      return -1;
    }

    if (a.state > b.state) {
      return 1;
    }

    return 0;
  });
}

it("defaults to page 1", async ({
  services: { mediaItemService },
  factories: { movieFactory },
}) => {
  const movieA = await movieFactory.createOne({ title: "A Movie" });

  // Create a second movie to ensure pagination works correctly
  await movieFactory.createOne({ title: "B Movie" });

  const { items } = await mediaItemService.getPaginatedMediaItems({
    itemsPerPage: 1,
  });

  expect(items).toHaveLength(1);
  expect(items[0]?.fullTitle).toBe(movieA.fullTitle);
});

it("defaults to 25 items per page", async ({
  seeders: { seedIndexedMovie },
  services: { mediaItemService },
}) => {
  await seedIndexedMovie(50);

  const { items } = await mediaItemService.getPaginatedMediaItems({
    filter: ["movie"],
  });

  expect(items).toHaveLength(25);
});

it("returns a paginated list of media items", async ({
  seeders: { seedIndexedMovie },
  services: { mediaItemService },
}) => {
  expect.assertions(4);

  const movies = await seedIndexedMovie(20);
  const sortedMovies = sortByTitleAndState(
    movies.map(({ movie }) => ({
      fullTitle: movie.fullTitle,
      state: movie.state,
    })),
  );

  let offset = 0;
  let cursor: string | null = null;

  const itemsPerPage = 5;

  do {
    const page = await mediaItemService.getPaginatedMediaItems({
      itemsPerPage,
      after: cursor,
    });

    expect(page.items).toStrictEqual(
      expect.arrayContaining(
        sortedMovies
          .slice(offset, offset + itemsPerPage)
          .map(({ fullTitle, state }) =>
            expect.objectContaining({
              fullTitle,
              state,
            }),
          ),
      ),
    );

    offset += itemsPerPage;
    cursor = page.endCursor;
  } while (offset < sortedMovies.length);
});

it("filters to the selected media item type", async ({
  seeders: { seedIndexedMovie, seedIndexedShow },
  services: { mediaItemService },
}) => {
  await seedIndexedMovie(10);
  await seedIndexedShow();

  const { items } = await mediaItemService.getPaginatedMediaItems({
    filter: ["movie"],
    itemsPerPage: 100,
  });

  expect(items).toHaveLength(10);
});

it("filters to movies and shows by default", async ({
  seeders: { seedIndexedMovie, seedIndexedShow },
  services: { mediaItemService },
}) => {
  await seedIndexedMovie(10);
  await seedIndexedShow();

  const { items } = await mediaItemService.getPaginatedMediaItems();

  expect(items).toStrictEqual(
    expect.not.arrayContaining([
      expect.objectContaining({
        type: expect.stringMatching(/^season|episode$/u),
      }),
    ]),
  );
});

it("orders by title and then state", async ({
  seeders: { seedIndexedMovie },
  services: { mediaItemService },
}) => {
  const movies = await seedIndexedMovie(10);

  const { items } = await mediaItemService.getPaginatedMediaItems();

  const expectedMovies = sortByTitleAndState(
    movies.map(({ movie }) => ({
      fullTitle: movie.fullTitle,
      state: movie.state,
    })),
  );

  expect(items).toStrictEqual(
    expect.arrayContaining(
      expectedMovies.map(({ fullTitle, state }) =>
        expect.objectContaining({
          fullTitle,
          state,
        }),
      ),
    ),
  );
});

it("returns unrequested items when includeUnrequestedItems is true", async ({
  seeders: { seedPartiallyRequestedShow },
  services: { mediaItemService },
}) => {
  const show = await seedPartiallyRequestedShow();

  const { items } = await mediaItemService.getPaginatedMediaItems({
    filter: ["season"],
    includeUnrequestedItems: true,
  });

  expect.assert(show.seasons);

  expect(items).toHaveLength(show.seasons.length);
});

it("does not return unrequested items when includeUnrequestedItems is false", async ({
  seeders: { seedPartiallyRequestedShow },
  services: { mediaItemService },
}) => {
  const show = await seedPartiallyRequestedShow();

  const { items } = await mediaItemService.getPaginatedMediaItems({
    filter: ["season"],
    includeUnrequestedItems: false,
  });

  expect.assert(show.seasons);

  expect(items).toHaveLength(
    show.seasons.filter((season) => season.isRequested).length,
  );
});

it("rejects requests for both the previous and next page", async ({
  services: { mediaItemService },
}) => {
  await expect(
    mediaItemService.getPaginatedMediaItems({ before: "a", after: "b" }),
  ).rejects.toThrow(
    "Cannot specify both 'before' and 'after' cursors for pagination.",
  );
});

it("returns the previous page before a cursor", async ({
  services: { mediaItemService },
  factories: { movieFactory },
}) => {
  for (const title of ["A Movie", "B Movie", "C Movie", "D Movie"]) {
    await movieFactory.createOne({ title });
  }

  const { endCursor } = await mediaItemService.getPaginatedMediaItems({
    itemsPerPage: 2,
  });
  const secondPage = await mediaItemService.getPaginatedMediaItems({
    itemsPerPage: 2,
    after: endCursor,
  });

  expect(secondPage.items.map(({ title }) => title)).toStrictEqual([
    "C Movie",
    "D Movie",
  ]);

  const firstPage = await mediaItemService.getPaginatedMediaItems({
    itemsPerPage: 2,
    before: secondPage.startCursor,
  });

  expect(firstPage.items.map(({ title }) => title)).toStrictEqual([
    "A Movie",
    "B Movie",
  ]);
});

it("does not skip items sharing a title and state across a page boundary", async ({
  services: { mediaItemService },
  factories: { movieFactory },
}) => {
  const movies = await movieFactory.create(3, { title: "Duplicate Movie" });

  const firstPage = await mediaItemService.getPaginatedMediaItems({
    itemsPerPage: 2,
  });
  const secondPage = await mediaItemService.getPaginatedMediaItems({
    itemsPerPage: 2,
    after: firstPage.endCursor,
  });

  expect(
    [...firstPage.items, ...secondPage.items].map(({ id }) => id).toSorted(),
  ).toStrictEqual(movies.map(({ id }) => id).toSorted());
});

describe("the other orders", () => {
  it("lists the items added last, first", async ({
    em,
    factories: { movieFactory },
    services: { mediaItemService },
  }) => {
    await movieFactory.createOne({
      title: "First",
      createdAt: new Date("2026-01-01"),
    });
    await movieFactory.createOne({
      title: "Last",
      createdAt: new Date("2026-03-01"),
    });
    await movieFactory.createOne({
      title: "Second",
      createdAt: new Date("2026-02-01"),
    });
    await em.flush();

    const firstPage = await mediaItemService.getPaginatedMediaItems({
      sort: "recently_added",
      itemsPerPage: 2,
    });
    const secondPage = await mediaItemService.getPaginatedMediaItems({
      sort: "recently_added",
      itemsPerPage: 2,
      after: firstPage.endCursor,
    });

    expect(firstPage.items.map(({ title }) => title)).toStrictEqual([
      "Last",
      "Second",
    ]);
    expect(firstPage.hasNextPage).toBe(true);
    expect(secondPage.items.map(({ title }) => title)).toStrictEqual(["First"]);
    expect(secondPage.hasNextPage).toBe(false);
  });

  it("lists the items released last first, and those without a date at the end, on whatever page they land", async ({
    em,
    factories: { movieFactory },
    services: { mediaItemService },
  }) => {
    const releaseDates = [
      "2020-01-01",
      null,
      "2026-01-01",
      null,
      "2020-01-01",
      null,
      "2023-01-01",
    ];

    for (const releaseDate of releaseDates) {
      await movieFactory.createOne({
        releaseDate: releaseDate === null ? null : new Date(releaseDate),
      });
    }

    await em.flush();

    const expectedYears = [2026, 2023, 2020, 2020, null, null, null];
    const yearsOf = (items: MediaItem[]) =>
      items.map(({ releaseDate }) => releaseDate?.getUTCFullYear() ?? null);

    // Every size, so that a page ends on each of them once
    for (let itemsPerPage = 1; itemsPerPage <= 8; itemsPerPage++) {
      const items: MediaItem[] = [];
      let after: string | null = null;
      let hasNextPage = true;

      while (hasNextPage) {
        const page = await mediaItemService.getPaginatedMediaItems({
          sort: "release_date",
          itemsPerPage,
          after,
        });

        expect(page.totalCount).toBe(7);
        expect(page.hasPrevPage).toBe(after !== null);

        items.push(...page.items);

        after = page.endCursor;
        ({ hasNextPage } = page);
      }

      expect(yearsOf(items)).toStrictEqual(expectedYears);
      expect(new Set(items.map(({ id }) => id)).size).toBe(7);

      // And back again, from the last item to the first
      const previousItems: MediaItem[] = [];
      const [lastItem] = items.slice(-1);
      let before: string | null = after;
      let hasPrevPage = true;

      while (hasPrevPage) {
        const page = await mediaItemService.getPaginatedMediaItems({
          sort: "release_date",
          itemsPerPage,
          before,
        });

        expect(page.hasNextPage).toBe(true);

        previousItems.unshift(...page.items);

        before = page.startCursor;
        ({ hasPrevPage } = page);
      }

      expect(
        [...previousItems, lastItem].map((item) => item?.id),
      ).toStrictEqual(items.map(({ id }) => id));
    }
  });

  it("still filters by type and state", async ({
    seeders: { seedCompletedMovie, seedIndexedMovie, seedCompletedShow },
    services: { mediaItemService },
  }) => {
    const { movie } = await seedCompletedMovie();

    await seedIndexedMovie();
    await seedCompletedShow();

    const { items, totalCount } = await mediaItemService.getPaginatedMediaItems(
      { sort: "release_date", filter: ["movie"], state: ["completed"] },
    );

    expect(items.map(({ id }) => id)).toStrictEqual([movie.id]);
    expect(totalCount).toBe(1);
  });
});

it("gives the IDs of every item that matches, not just a page of them", async ({
  seeders: { seedIndexedMovie, seedIndexedShow },
  services: { mediaItemService },
}) => {
  const movies = await seedIndexedMovie(30);

  await seedIndexedShow();

  const ids = await mediaItemService.getMediaItemIds({ filter: ["movie"] });

  expect(ids.toSorted()).toStrictEqual(
    movies.map(({ movie }) => movie.id).toSorted(),
  );

  await expect(
    mediaItemService.getMediaItemIds({ state: ["failed"] }),
  ).resolves.toStrictEqual([]);
});
