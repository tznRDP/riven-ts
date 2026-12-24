import { HttpResponse, http } from "msw/http";
import assert from "node:assert";
import { expect, vi } from "vitest";

import { it as baseIt } from "../../__tests__/tmdb.test-context.ts";

const page = (results: object[]) => ({
  page: 1,
  total_pages: 1,
  total_results: results.length,
  results,
});

const it = baseIt
  .extend(
    "createMovie",
    () => (id: number, title: string, backdrop: string | null) => ({
      id,
      title,
      // TMDB often has neither for a movie that's years away
      overview: "",
      release_date: "",
      backdrop_path: backdrop,
      poster_path: "/poster.jpg",
      original_language: "en",
      genre_ids: [27],
    }),
  )
  .extend(
    "createShow",
    () => (id: number, name: string, backdrop: string | null) => ({
      id,
      name,
      overview: "",
      first_air_date: "",
      backdrop_path: backdrop,
      poster_path: "/poster.jpg",
      original_language: "en",
      genre_ids: [18],
      origin_country: ["US"],
    }),
  )
  .extend("query", ({ gqlContext, gqlServer }) => async (source: string) => {
    const { body } = await gqlServer.executeOperation(
      { query: source },
      { contextValue: gqlContext },
    );

    assert.ok(body.kind === "single");
    expect(body.singleResult.errors).toBeUndefined();

    return structuredClone(body.singleResult.data);
  });

it("lists the most popular movies, also those without an overview yet", async ({
  createMovie,
  query,
  server,
}) => {
  const params = vi.fn<(params: object) => void>();

  server.use(
    http.get("**/discover/movie", ({ request }) => {
      params(Object.fromEntries(new URL(request.url).searchParams));

      return HttpResponse.json(page([createMovie(1, "Popular", null)]));
    }),
  );

  await expect(
    query("{ tmdbDiscover(type: movie, page: 3) { id type title } }"),
  ).resolves.toStrictEqual({
    tmdbDiscover: [{ id: "1", type: "movie", title: "Popular" }],
  });

  expect(params).toHaveBeenCalledExactlyOnceWith({
    sort_by: "popularity.desc",
    page: "3",
  });
});

it("lists the most popular shows by their TVDB IDs", async ({
  createShow,
  query,
  server,
}) => {
  server.use(
    http.get("**/discover/tv", () =>
      HttpResponse.json(page([createShow(1, "Popular", null)])),
    ),
    http.get("**/tv/1/external_ids", () =>
      HttpResponse.json({ imdb_id: null, tvdb_id: 100 }),
    ),
  );

  await expect(
    query("{ tmdbDiscover(type: show) { id type title isRequestable } }"),
  ).resolves.toStrictEqual({
    tmdbDiscover: [
      { id: "100", type: "show", title: "Popular", isRequestable: true },
    ],
  });
});

it.for([
  ["movie", "movie", "primary_release_date.gte"],
  ["show", "tv", "first_air_date.gte"],
] as const)(
  "only lists %ss that come out from tomorrow on as upcoming",
  async ([type, path, dateParam], { query, server }) => {
    vi.useFakeTimers({ now: new Date(2026, 11, 24, 12), toFake: ["Date"] });

    const params = vi.fn<(params: object) => void>();

    server.use(
      http.get(`**/discover/${path}`, ({ request }) => {
        params(Object.fromEntries(new URL(request.url).searchParams));

        return HttpResponse.json(page([]));
      }),
    );

    // Empty rather than an error, as it's also what's past the last page
    await expect(
      query(`{ tmdbDiscover(type: ${type}, isUpcoming: true) { id } }`),
    ).resolves.toStrictEqual({ tmdbDiscover: [] });

    expect(params).toHaveBeenCalledExactlyOnceWith({
      sort_by: "popularity.desc",
      [dateParam]: "2026-12-25",
      page: "1",
    });

    vi.useRealTimers();
  },
);

it("lists the movies in a genre", async ({ createMovie, query, server }) => {
  server.use(
    http.get("**/discover/movie", ({ request }) =>
      HttpResponse.json(
        page(
          new URL(request.url).searchParams.get("with_genres") === "27"
            ? [createMovie(1, "Horror", null)]
            : [],
        ),
      ),
    ),
  );

  await expect(
    query('{ tmdbDiscover(type: movie, genreId: "27") { title } }'),
  ).resolves.toStrictEqual({ tmdbDiscover: [{ title: "Horror" }] });
});

it("gives each genre a picture of its own, from its most popular title that has one", async ({
  createMovie,
  query,
  server,
}) => {
  const hit = createMovie(1, "In Both Genres", "/hit.jpg");
  const movies: Record<string, object[]> = {
    28: [createMovie(2, "No Backdrop", null), hit],
    27: [hit, createMovie(3, "Runner-up", "/runner-up.jpg")],
    99: [],
  };

  server.use(
    http.get("**/genre/movie/list", () =>
      HttpResponse.json({
        genres: [
          { id: 28, name: "Action" },
          { id: 27, name: "Horror" },
          { id: 99, name: "Documentary" },
          { id: 18, name: "Drama" },
        ],
      }),
    ),
    http.get("**/discover/movie", ({ request }) => {
      const genreId = new URL(request.url).searchParams.get("with_genres");
      const results = movies[genreId ?? ""];

      return results
        ? HttpResponse.json(page(results))
        : HttpResponse.json(null, { status: 404 });
    }),
  );

  await expect(
    query("{ tmdbGenres(type: movie) { id name backdropUrl } }"),
  ).resolves.toStrictEqual({
    tmdbGenres: [
      {
        id: "28",
        name: "Action",
        backdropUrl: "https://image.tmdb.org/t/p/w780/hit.jpg",
      },
      {
        id: "27",
        name: "Horror",
        backdropUrl: "https://image.tmdb.org/t/p/w780/runner-up.jpg",
      },
      // Neither one without a picture nor a lookup that fails holds the others up
      { id: "99", name: "Documentary", backdropUrl: null },
      { id: "18", name: "Drama", backdropUrl: null },
    ],
  });
});

it("only looks for pictures when they're asked for", async ({
  query,
  server,
}) => {
  const discover = vi.fn<() => void>();

  server.use(
    http.get("**/genre/tv/list", () =>
      HttpResponse.json({ genres: [{ id: 18, name: "Drama" }] }),
    ),
    http.get("**/discover/tv", () => {
      discover();

      return HttpResponse.json(page([]));
    }),
  );

  await expect(
    query("{ tmdbGenres(type: show) { id name } }"),
  ).resolves.toStrictEqual({ tmdbGenres: [{ id: "18", name: "Drama" }] });

  expect(discover).not.toHaveBeenCalled();
});
