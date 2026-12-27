import { expect, it, vi } from "vitest";

import { loadPicks } from "./load-picks.ts";

import type { GetPicksQueryVariables } from "../_queries/get-picks.query.typegen.ts";

const mocks = vi.hoisted(() => ({
  query:
    vi.fn<
      (options: { variables: GetPicksQueryVariables }) => Promise<unknown>
    >(),
}));

vi.mock(import("#lib/graphql/service-client.ts"), () => ({
  query: mocks.query as never,
}));

vi.mock(
  import("next/cache"),
  () => ({ cacheLife: vi.fn<() => void>() }) as never,
);

/** Answers with one title, called after the list it's from. */
const answer = ({
  variables: { type, filters },
}: {
  variables: GetPicksQueryVariables;
}) => ({
  data: {
    tmdbDiscover: [{ type, id: JSON.stringify(filters), title: "A title" }],
  },
});

it.beforeEach(() => {
  vi.resetAllMocks();
});

it("leaves out a row that can't be loaded", async () => {
  mocks.query.mockImplementation((options) =>
    // The first of the set's themes
    options.variables.filters.yearFrom === 1980
      ? Promise.reject(new Error("TMDB is down"))
      : Promise.resolve(answer(options)),
  );

  const rows = await loadPicks("all", 0, 2026);

  expect(rows.map(({ theme }) => theme)).toStrictEqual([
    "hidden-gems",
    "best-of-the-2010s",
  ]);
});

it("fails when no row can be loaded", async () => {
  mocks.query.mockRejectedValue(new Error("TMDB is down"));

  await expect(loadPicks("all", 0, 2026)).rejects.toThrow(
    "Failed to load any picks from TMDB",
  );
});
