import { HttpResponse, http } from "msw/http";
import { expect } from "vitest";

import { it } from "../../__tests__/tmdb.test-context.ts";

const collection = {
  id: 2344,
  name: "The Matrix Collection",
  overview: "The Matrix trilogy, and the film that followed it.",
  poster_path: "/poster.jpg",
  backdrop_path: "/backdrop.jpg",
  // TMDB doesn't list a collection's movies in any particular order
  parts: [
    { id: 604, title: "The Matrix Reloaded", release_date: "2003-05-15" },
    { id: 9999, title: "The Matrix 5", release_date: "" },
    { id: 603, title: "The Matrix", release_date: "1999-03-31" },
    { id: 605, title: "The Matrix Revolutions", release_date: "2003-11-05" },
  ],
};

it("looks up a collection and lists its movies, oldest first", async ({
  gqlContext,
  gqlServer,
  server,
}) => {
  let lookups = 0;

  server.use(
    http.get("https://api.themoviedb.org/3/collection/2344", () => {
      lookups += 1;

      return HttpResponse.json(collection);
    }),
  );

  const { body } = await gqlServer.executeOperation(
    {
      query: `
        query TmdbCollection {
          tmdbCollection(id: 2344) {
            id
            name
            overview
            posterUrl
            backdropUrl
            movies {
              id
              title
              year
            }
          }
        }
      `,
    },
    { contextValue: gqlContext },
  );

  expect.assert(body.kind === "single");
  expect(body.singleResult.errors).toBeUndefined();
  expect(structuredClone(body.singleResult.data)).toStrictEqual({
    tmdbCollection: {
      id: "2344",
      name: "The Matrix Collection",
      overview: "The Matrix trilogy, and the film that followed it.",
      posterUrl: "https://image.tmdb.org/t/p/original/poster.jpg",
      backdropUrl: "https://image.tmdb.org/t/p/original/backdrop.jpg",
      movies: [
        { id: "603", title: "The Matrix", year: 1999 },
        { id: "604", title: "The Matrix Reloaded", year: 2003 },
        { id: "605", title: "The Matrix Revolutions", year: 2003 },
        { id: "9999", title: "The Matrix 5", year: null },
      ],
    },
  });
  // The collection, its overview and its movies all come from one lookup
  expect(lookups).toBe(1);
});

it("lists the movies of the collection a movie is in", async ({
  gqlContext,
  gqlServer,
  server,
}) => {
  let lookups = 0;

  server.use(
    http.get("https://api.themoviedb.org/3/movie/603", () =>
      HttpResponse.json({
        id: 603,
        genres: [],
        belongs_to_collection: {
          id: 2344,
          name: "The Matrix Collection",
          poster_path: null,
          backdrop_path: null,
        },
      }),
    ),
    http.get("https://api.themoviedb.org/3/collection/2344", () => {
      lookups += 1;

      return HttpResponse.json(collection);
    }),
  );

  const { body } = await gqlServer.executeOperation(
    {
      query: `
        query TmdbMovieCollection {
          tmdbItem(id: 603) {
            collection {
              name
              overview
              movies {
                title
              }
            }
          }
        }
      `,
    },
    { contextValue: gqlContext },
  );

  expect.assert(body.kind === "single");
  expect(body.singleResult.errors).toBeUndefined();
  expect(structuredClone(body.singleResult.data)).toStrictEqual({
    tmdbItem: {
      collection: {
        name: "The Matrix Collection",
        overview: "The Matrix trilogy, and the film that followed it.",
        movies: [
          { title: "The Matrix" },
          { title: "The Matrix Reloaded" },
          { title: "The Matrix Revolutions" },
          { title: "The Matrix 5" },
        ],
      },
    },
  });
  expect(lookups).toBe(1);
});
