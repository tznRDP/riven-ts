import { HttpResponse, http } from "msw/http";
import assert from "node:assert";
import { expect } from "vitest";

import { it } from "../../__tests__/tmdb.test-context.ts";

const castCredit = (
  id: number,
  mediaType: "movie" | "tv",
  date: string,
  character: string,
) => ({
  id,
  media_type: mediaType,
  ...(mediaType === "movie"
    ? { title: `Movie ${id.toString()}`, release_date: date }
    : { name: `Show ${id.toString()}`, first_air_date: date }),
  overview: "An overview.",
  poster_path: `/poster-${id.toString()}.jpg`,
  backdrop_path: null,
  original_language: "en",
  genre_ids: [18],
  character,
});

const bryanCranston = {
  id: 17_419,
  name: "Bryan Cranston",
  biography: "An American actor.",
  birthday: "1956-03-07",
  deathday: null,
  place_of_birth: "Hollywood, California, USA",
  profile_path: "/cranston.jpg",
  known_for_department: "Acting",
  gender: 2,
  imdb_id: "nm0186505",
  combined_credits: {
    cast: [
      {
        ...castCredit(1396, "tv", "2008-01-20", "Walter White"),
        backdrop_path: "/breaking-bad.jpg",
        vote_count: 16_000,
      },
      castCredit(1396, "tv", "2008-01-20", "Heisenberg"),
      // A talk show, with more votes than anything they're in
      {
        ...castCredit(59_941, "tv", "2014-02-17", "Self - Guest"),
        backdrop_path: "/tonight-show.jpg",
        genre_ids: [10_767],
        vote_count: 20_000,
      },
      ...Array.from({ length: 21 }, (_, index) =>
        castCredit(
          1000 + index,
          "movie",
          `19${(70 + index).toString()}-01-01`,
          `Part ${index.toString()}`,
        ),
      ),
    ],
    crew: [
      {
        ...castCredit(1396, "tv", "2008-01-20", ""),
        character: undefined,
        job: "Director",
      },
      {
        ...castCredit(1396, "tv", "2008-01-20", ""),
        character: undefined,
        job: "Producer",
      },
    ],
  },
};

const personHandlers = [
  http.get("**/person/17419", ({ request }) => {
    if (
      new URL(request.url).searchParams.get("append_to_response") !==
      "combined_credits"
    ) {
      return HttpResponse.json(null, { status: 400 });
    }

    return HttpResponse.json(bryanCranston);
  }),
  http.get("**/tv/1396/external_ids", () =>
    HttpResponse.json({ id: 1396, imdb_id: "tt0903747", tvdb_id: 81_189 }),
  ),
];

it("looks up a person's profile", async ({ gqlContext, gqlServer, server }) => {
  server.use(...personHandlers);

  const { body } = await gqlServer.executeOperation(
    {
      query: `
        query TmdbPerson {
          tmdbPerson(id: "17419") {
            id
            name
            biography
            birthday
            deathday
            placeOfBirth
            profileUrl
            backdropUrls
            knownForDepartment
            profession
            imdbId
          }
        }
      `,
    },
    { contextValue: gqlContext },
  );

  assert.ok(body.kind === "single");

  expect(body.singleResult.errors).toBeUndefined();
  expect(structuredClone(body.singleResult.data?.["tmdbPerson"])).toStrictEqual(
    {
      id: "17419",
      name: "Bryan Cranston",
      biography: "An American actor.",
      birthday: "1956-03-07T00:00:00.000Z",
      deathday: null,
      placeOfBirth: "Hollywood, California, USA",
      profileUrl: "https://image.tmdb.org/t/p/h632/cranston.jpg",
      // From what they're best known for, rather than a talk show they were on
      backdropUrls: ["https://image.tmdb.org/t/p/original/breaking-bad.jpg"],
      knownForDepartment: "Acting",
      profession: "Actor",
      imdbId: "nm0186505",
    },
  );
});

const creditsQuery = `
  query TmdbPersonCredits($role: TmdbCreditRole!, $page: Int!) {
    tmdbPerson(id: "17419") {
      creditCount(role: $role)
      credits(role: $role, page: $page) {
        roles
        item {
          id
          type
          title
          isRequestable
        }
      }
    }
  }
`;

it("lists a person's parts a page at a time, newest first, without talk shows", async ({
  gqlContext,
  gqlServer,
  server,
}) => {
  server.use(...personHandlers);

  const { body } = await gqlServer.executeOperation<{
    tmdbPerson: {
      creditCount: number;
      credits: { roles: string[]; item: { id: string; title: string } }[];
    };
  }>(
    { query: creditsQuery, variables: { role: "cast", page: 1 } },
    { contextValue: gqlContext },
  );

  assert.ok(body.kind === "single");

  expect(body.singleResult.errors).toBeUndefined();

  const person = body.singleResult.data?.tmdbPerson;

  expect(person?.creditCount).toBe(22);
  expect(person?.credits).toHaveLength(20);
  // The show is the newest, under its TVDB ID, with both of its parts
  expect(structuredClone(person?.credits[0])).toStrictEqual({
    roles: ["Walter White", "Heisenberg"],
    item: {
      id: "81189",
      type: "show",
      title: "Show 1396",
      isRequestable: true,
    },
  });
  expect(person?.credits[1]?.item.title).toBe("Movie 1020");
});

it("gives the rest of a person's parts on the next page", async ({
  gqlContext,
  gqlServer,
  server,
}) => {
  server.use(...personHandlers);

  const { body } = await gqlServer.executeOperation<{
    tmdbPerson: { credits: { item: { title: string } }[] };
  }>(
    { query: creditsQuery, variables: { role: "cast", page: 2 } },
    { contextValue: gqlContext },
  );

  assert.ok(body.kind === "single");

  expect(body.singleResult.errors).toBeUndefined();
  expect(
    body.singleResult.data?.tmdbPerson.credits.map(({ item }) => item.title),
  ).toStrictEqual(["Movie 1001", "Movie 1000"]);
});

it("lists a person's work behind the camera with every job they did", async ({
  gqlContext,
  gqlServer,
  server,
}) => {
  server.use(...personHandlers);

  const { body } = await gqlServer.executeOperation<{
    tmdbPerson: {
      creditCount: number;
      credits: { roles: string[]; item: { title: string } }[];
    };
  }>(
    { query: creditsQuery, variables: { role: "crew", page: 1 } },
    { contextValue: gqlContext },
  );

  assert.ok(body.kind === "single");

  expect(body.singleResult.errors).toBeUndefined();
  expect(body.singleResult.data?.tmdbPerson.creditCount).toBe(1);
  expect(body.singleResult.data?.tmdbPerson.credits[0]?.roles).toStrictEqual([
    "Director",
    "Producer",
  ]);
});
