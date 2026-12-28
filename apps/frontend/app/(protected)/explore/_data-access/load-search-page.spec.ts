import { expect, it, vi } from "vitest";

import { GET_PEOPLE_AMONG_RESULTS } from "../_queries/get-people-among-results.query.ts";
import { GET_SEARCH_RESULTS } from "../_queries/get-search-results.query.ts";
import { GET_SEARCH_STUDIOS } from "../_queries/get-search-studios.query.ts";
import { loadSearchPage } from "./load-search-page.ts";

import type { ExploreTab } from "../_utilities/explore-view.ts";
import type { DocumentNode } from "@apollo/client";

const runQuery =
  vi.fn<(options: { query: DocumentNode }) => Promise<unknown>>();

const loadPage = async (type: ExploreTab, page: number) =>
  loadSearchPage(runQuery as never, "fox", type, page);

const movie = { id: "1", type: "movie", title: "Foxcatcher" };
const person = {
  id: "2",
  name: "Megan Fox",
  profileUrl: null,
  profession: "Actress",
};

const createStudio = (id: string, logoUrl: string | null) => ({
  id,
  name: `Fox ${id}`,
  logoUrl,
});

/** Answers each query with its own data, and fails the ones there's nothing for. */
const answerWith = (answers: Map<DocumentNode, unknown>) => {
  runQuery.mockImplementation(({ query }) =>
    answers.has(query)
      ? Promise.resolve({ data: answers.get(query) })
      : Promise.reject(new Error("TMDB is down")),
  );
};

const results = { search: { results: [{ item: movie }], errors: [] } };

it.beforeEach(() => {
  vi.resetAllMocks();
});

it("has a few studios with a logo among everything, on the first page only", async () => {
  answerWith(
    new Map<DocumentNode, unknown>([
      [GET_SEARCH_RESULTS, results],
      [
        GET_PEOPLE_AMONG_RESULTS,
        { tmdbSearch: { peopleAmongTitles: [{ position: 0, person }] } },
      ],
      [
        GET_SEARCH_STUDIOS,
        {
          tmdbSearch: {
            studios: [
              createStudio("3", "/a.png"),
              createStudio("4", null),
              createStudio("5", "/b.png"),
              createStudio("6", "/c.png"),
              createStudio("7", "/d.png"),
            ],
          },
        },
      ],
    ]),
  );

  const { items: first } = await loadPage("all", 1);
  const { items: second } = await loadPage("all", 2);

  expect(first.map(({ id }) => id)).toStrictEqual(["2", "1", "3", "5", "6"]);
  expect(second.map(({ id }) => id)).toStrictEqual(["2", "1"]);
});

it("still has the movies and shows when people and studios can't be loaded", async () => {
  answerWith(new Map([[GET_SEARCH_RESULTS, results]]));

  const { items } = await loadPage("all", 1);

  expect(items).toStrictEqual([movie]);
});

it("fails on a tab whose own results can't be loaded", async () => {
  answerWith(new Map());

  await expect(loadPage("person", 1)).rejects.toThrow("TMDB is down");
});
