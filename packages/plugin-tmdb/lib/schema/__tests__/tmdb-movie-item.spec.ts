import { HttpResponse, http } from "msw/http";
import { expect } from "vitest";

import { movieDetailsHandler } from "../../__generated__/handlers/movieDetailsHandler.ts";
import { it } from "../../__tests__/tmdb.test-context.ts";

import type { TmdbIndexerData } from "../types/tmdb-indexer-data.type.ts";

const movieItemQuery = `
  query TmdbMovieItem {
    tmdbItem(id: 603) {
      id
      title
      overview
      type
      isRequestable
      language
      posterUrl
      backdropUrl
      releaseDate
      year
      runtime
      imdbId
      genres {
        id
        name
      }
    }
  }
`;

it("looks up a movie by its TMDB ID", async ({
  gqlContext,
  gqlServer,
  server,
}) => {
  server.use(
    movieDetailsHandler({
      id: 603,
      title: "The Matrix",
      overview: "A hacker learns the truth about reality.",
      original_language: "en",
      poster_path: "/poster.jpg",
      backdrop_path: "/backdrop.jpg",
      release_date: "1999-03-31",
      imdb_id: "tt0133093",
      genres: [{ id: 28, name: "Action" }],
      runtime: 136,
      status: "Released",
      spoken_languages: [
        { english_name: "English", iso_639_1: "en", name: "English" },
      ],
      production_companies: [
        {
          id: 79,
          name: "Village Roadshow Pictures",
          logo_path: "/logo.png",
          origin_country: "US",
        },
      ],
    }),
  );

  const { body } = await gqlServer.executeOperation<{
    tmdbItem: TmdbIndexerData;
  }>({ query: movieItemQuery }, { contextValue: gqlContext });

  expect.assert(body.kind === "single");
  expect(body.singleResult.errors).toBeUndefined();
  expect(structuredClone(body.singleResult.data?.tmdbItem)).toStrictEqual({
    id: "603",
    title: "The Matrix",
    overview: "A hacker learns the truth about reality.",
    type: "movie",
    isRequestable: true,
    language: "en",
    posterUrl: "https://image.tmdb.org/t/p/original/poster.jpg",
    backdropUrl: "https://image.tmdb.org/t/p/original/backdrop.jpg",
    // TMDB dates are parsed as midnight in the server's time zone
    releaseDate: new Date(1999, 2, 31).toISOString(),
    year: 1999,
    runtime: "136 minutes",
    imdbId: "tt0133093",
    genres: [{ id: "28", name: "Action" }],
  });
});

it("defaults the details TMDB omits", async ({
  gqlContext,
  gqlServer,
  server,
}) => {
  server.use(
    http.get("https://api.themoviedb.org/3/movie/603", () =>
      HttpResponse.json({ id: 603, genres: [] }),
    ),
    http.get("https://api.themoviedb.org/3/movie/603/external_ids", () =>
      HttpResponse.json({ id: 603 }),
    ),
  );

  const { body } = await gqlServer.executeOperation<{
    tmdbItem: TmdbIndexerData;
  }>({ query: movieItemQuery }, { contextValue: gqlContext });

  expect.assert(body.kind === "single");
  expect(body.singleResult.errors).toBeUndefined();
  expect(structuredClone(body.singleResult.data?.tmdbItem)).toStrictEqual({
    id: "603",
    title: "",
    overview: "",
    type: "movie",
    isRequestable: true,
    language: null,
    posterUrl: null,
    backdropUrl: null,
    releaseDate: null,
    year: null,
    runtime: null,
    imdbId: null,
    genres: [],
  });
});

const originalTitleQuery = `
  query TmdbMovieOriginalTitle {
    tmdbItem(id: 496243) {
      title
      originalTitle
      romanisedOriginalTitle
    }
  }
`;

it("gives a foreign movie its original title, in its own letters and in ours", async ({
  gqlContext,
  gqlServer,
  server,
}) => {
  server.use(
    http.get("https://api.themoviedb.org/3/movie/496243", () =>
      HttpResponse.json({
        id: 496_243,
        genres: [],
        title: "Parasite",
        original_title: "기생충",
        original_language: "ko",
        origin_country: ["KR"],
      }),
    ),
    http.get(
      "https://api.themoviedb.org/3/movie/496243/alternative_titles",
      () =>
        HttpResponse.json({
          id: 496_243,
          titles: [
            { iso_3166_1: "TR", title: "Parazit", type: "" },
            { iso_3166_1: "KR", title: "Gisaengchung", type: "" },
          ],
        }),
    ),
  );

  const { body } = await gqlServer.executeOperation<{
    tmdbItem: TmdbIndexerData;
  }>({ query: originalTitleQuery }, { contextValue: gqlContext });

  expect.assert(body.kind === "single");
  expect(body.singleResult.errors).toBeUndefined();
  expect(structuredClone(body.singleResult.data?.tmdbItem)).toStrictEqual({
    title: "Parasite",
    originalTitle: "기생충",
    romanisedOriginalTitle: "Gisaengchung",
  });
});

it("doesn't look for another spelling when the original title is in our letters", async ({
  gqlContext,
  gqlServer,
  server,
}) => {
  // A request for its alternative titles would have no handler, and fail the query
  server.use(
    http.get("https://api.themoviedb.org/3/movie/496243", () =>
      HttpResponse.json({
        id: 496_243,
        genres: [],
        title: "Let the Right One In",
        original_title: "Låt den rätte komma in",
        original_language: "sv",
        origin_country: ["SE"],
      }),
    ),
  );

  const { body } = await gqlServer.executeOperation<{
    tmdbItem: TmdbIndexerData;
  }>({ query: originalTitleQuery }, { contextValue: gqlContext });

  expect.assert(body.kind === "single");
  expect(body.singleResult.errors).toBeUndefined();
  expect(structuredClone(body.singleResult.data?.tmdbItem)).toStrictEqual({
    title: "Let the Right One In",
    originalTitle: "Låt den rätte komma in",
    romanisedOriginalTitle: null,
  });
});

const movieOriginQuery = `
  query TmdbMovieOrigin {
    tmdbItem(id: 603) {
      originCountry
      collection {
        id
        name
        posterUrl
        backdropUrl
      }
    }
  }
`;

it("gives a movie its origin country and the collection it's in", async ({
  gqlContext,
  gqlServer,
  server,
}) => {
  server.use(
    http.get("https://api.themoviedb.org/3/movie/603", () =>
      HttpResponse.json({
        id: 603,
        genres: [],
        origin_country: ["US"],
        belongs_to_collection: {
          id: 2344,
          name: "The Matrix Collection",
          poster_path: "/collection-poster.jpg",
          backdrop_path: null,
        },
      }),
    ),
  );

  const { body } = await gqlServer.executeOperation<{
    tmdbItem: TmdbIndexerData;
  }>({ query: movieOriginQuery }, { contextValue: gqlContext });

  expect.assert(body.kind === "single");
  expect(body.singleResult.errors).toBeUndefined();
  expect(structuredClone(body.singleResult.data?.tmdbItem)).toStrictEqual({
    originCountry: ["US"],
    collection: {
      id: "2344",
      name: "The Matrix Collection",
      posterUrl: "https://image.tmdb.org/t/p/original/collection-poster.jpg",
      backdropUrl: null,
    },
  });
});

it("leaves out a collection TMDB describes some other way", async ({
  gqlContext,
  gqlServer,
  server,
}) => {
  server.use(
    http.get("https://api.themoviedb.org/3/movie/603", () =>
      HttpResponse.json({
        id: 603,
        genres: [],
        belongs_to_collection: { id: "not a number" },
      }),
    ),
  );

  const { body } = await gqlServer.executeOperation<{
    tmdbItem: TmdbIndexerData;
  }>({ query: movieOriginQuery }, { contextValue: gqlContext });

  expect.assert(body.kind === "single");
  expect(body.singleResult.errors).toBeUndefined();
  expect(structuredClone(body.singleResult.data?.tmdbItem)).toStrictEqual({
    originCountry: null,
    collection: null,
  });
});

const crewMember = (id: number, name: string, job: string) => ({
  adult: false,
  gender: 1,
  id,
  known_for_department: "Directing",
  name,
  original_name: name,
  popularity: 1,
  profile_path: null,
  credit_id: `credit-${id.toString()}-${job}`,
  department: job === "Director" ? "Directing" : "Writing",
  job,
});

it("gives a movie its directors, each once", async ({
  gqlContext,
  gqlServer,
  server,
}) => {
  server.use(
    http.get("https://api.themoviedb.org/3/movie/603", () =>
      HttpResponse.json({ id: 603, genres: [] }),
    ),
    http.get("https://api.themoviedb.org/3/movie/603/credits", () =>
      HttpResponse.json({
        id: 603,
        cast: [],
        crew: [
          crewMember(9340, "Lana Wachowski", "Director"),
          crewMember(9340, "Lana Wachowski", "Writer"),
          crewMember(9339, "Lilly Wachowski", "Director"),
          crewMember(9339, "Lilly Wachowski", "Director"),
        ],
      }),
    ),
  );

  const { body } = await gqlServer.executeOperation<{
    tmdbItem: TmdbIndexerData;
  }>(
    {
      query: `
        query TmdbMovieDirectors {
          tmdbItem(id: 603) {
            ... on TmdbIndexerData {
              directors {
                id
                name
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
  expect(structuredClone(body.singleResult.data?.tmdbItem)).toStrictEqual({
    directors: [
      { id: "9340", name: "Lana Wachowski" },
      { id: "9339", name: "Lilly Wachowski" },
    ],
  });
});

const movieMoneyQuery = `
  query TmdbMovieMoney {
    tmdbItem(id: 299534) {
      budget
      revenue
    }
  }
`;

it("gives a movie's budget and revenue, even past what a 32-bit number holds", async ({
  gqlContext,
  gqlServer,
  server,
}) => {
  server.use(
    movieDetailsHandler({
      id: 299_534,
      title: "Avengers: Endgame",
      budget: 356_000_000,
      revenue: 2_799_439_100,
      genres: [],
    }),
  );

  const { body } = await gqlServer.executeOperation<{
    tmdbItem: Pick<TmdbIndexerData, "budget" | "revenue">;
  }>({ query: movieMoneyQuery }, { contextValue: gqlContext });

  expect.assert(body.kind === "single");
  expect(body.singleResult.errors).toBeUndefined();
  expect(structuredClone(body.singleResult.data?.tmdbItem)).toStrictEqual({
    budget: 356_000_000,
    revenue: 2_799_439_100,
  });
});
