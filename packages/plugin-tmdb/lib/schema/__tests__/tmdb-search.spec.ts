import { HttpResponse, http } from "msw/http";
import assert from "node:assert";
import { expect } from "vitest";

import { it as baseIt } from "../../__tests__/tmdb.test-context.ts";

const page = (results: object[], total = results.length) =>
  HttpResponse.json({
    page: 1,
    total_pages: 1,
    total_results: total,
    results,
  });

const it = baseIt
  .extend("createPerson", () => (id: number, name: string, extra = {}) => ({
    id,
    name,
    profile_path: `/${id.toString()}.jpg`,
    known_for_department: "Acting",
    gender: 2,
    adult: false,
    ...extra,
  }))
  .extend("query", ({ gqlContext, gqlServer }) => async (source: string) => {
    const { body } = await gqlServer.executeOperation(
      { query: source },
      { contextValue: gqlContext },
    );

    assert.ok(body.kind === "single");
    expect(body.singleResult.errors).toBeUndefined();

    return structuredClone(body.singleResult.data);
  });

it("finds people, with their photo and what they do", async ({
  createPerson,
  query,
  server,
}) => {
  server.use(
    http.get("**/search/person", ({ request }) => {
      const { searchParams } = new URL(request.url);

      return searchParams.get("query") === "fox" &&
        searchParams.get("page") === "2"
        ? page([
            createPerson(1, "Megan Fox", { gender: 1 }),
            createPerson(2, "Not For Here", { adult: true }),
            createPerson(3, "Terry Fox", {
              profile_path: null,
              known_for_department: "Directing",
            }),
          ])
        : page([]);
    }),
  );

  await expect(
    query(
      '{ tmdbSearch(query: "fox") { people(page: 2) { id name profileUrl profession } } }',
    ),
  ).resolves.toStrictEqual({
    tmdbSearch: {
      people: [
        {
          id: "1",
          name: "Megan Fox",
          profileUrl: "https://image.tmdb.org/t/p/h632/1.jpg",
          profession: "Actress",
        },
        {
          id: "3",
          name: "Terry Fox",
          profileUrl: null,
          profession: "Director",
        },
      ],
    },
  });
});

it("says where people go among the movies and shows of a search", async ({
  createPerson,
  query,
  server,
}) => {
  const title = (id: number, mediaType: "movie" | "tv") => ({
    media_type: mediaType,
    id,
    title: "Fox",
    name: "Fox",
    overview: "",
    backdrop_path: null,
    poster_path: null,
    original_language: "en",
    genre_ids: [],
  });

  server.use(
    http.get("**/search/multi", () =>
      page([
        title(10, "movie"),
        { ...createPerson(1, "Megan Fox"), media_type: "person" },
        // Left out, so what's after it moves up
        {
          ...createPerson(2, "Not For Here", { adult: true }),
          media_type: "person",
        },
        title(11, "tv"),
        { ...createPerson(3, "Jamie Foxx"), media_type: "person" },
      ]),
    ),
  );

  await expect(
    query(
      '{ tmdbSearch(query: "fox") { peopleAmongTitles { position person { name } } } }',
    ),
  ).resolves.toStrictEqual({
    tmdbSearch: {
      peopleAmongTitles: [
        { position: 1, person: { name: "Megan Fox" } },
        { position: 3, person: { name: "Jamie Foxx" } },
      ],
    },
  });
});

it("finds studios, those with a logo first", async ({ query, server }) => {
  server.use(
    http.get("**/search/company", () =>
      page([
        { id: 1, name: "Fox Nobody Knows", logo_path: null },
        { id: 25, name: "20th Century Fox", logo_path: "/fox.png" },
      ]),
    ),
  );

  await expect(
    query('{ tmdbSearch(query: "fox") { studios { id name logoUrl } } }'),
  ).resolves.toStrictEqual({
    tmdbSearch: {
      studios: [
        {
          id: "25",
          name: "20th Century Fox",
          logoUrl:
            "https://image.tmdb.org/t/p/w780_filter(duotone,ffffff,bababa)/fox.png",
        },
        { id: "1", name: "Fox Nobody Knows", logoUrl: null },
      ],
    },
  });
});

it("counts the results of each kind of search", async ({ query, server }) => {
  server.use(
    http.get("**/search/multi", () => page([], 100)),
    http.get("**/search/movie", () => page([], 60)),
    http.get("**/search/tv", () => page([], 30)),
    http.get("**/search/person", () => page([], 10)),
    http.get("**/search/company", () => page([], 5)),
  );

  await expect(
    query(`{
      tmdbSearch(query: "fox") {
        total
        movies: total(type: movie)
        shows: total(type: show)
        people: total(type: person)
        studios: total(type: studio)
      }
    }`),
  ).resolves.toStrictEqual({
    tmdbSearch: { total: 100, movies: 60, shows: 30, people: 10, studios: 5 },
  });
});
