import { HttpResponse, http } from "msw/http";
import assert from "node:assert";
import { expect } from "vitest";

import { it } from "../../__tests__/tmdb.test-context.ts";

it("lists the people most looked at, without those from adult films", async ({
  gqlContext,
  gqlServer,
  server,
}) => {
  server.use(
    http.get("**/person/popular", ({ request }) =>
      HttpResponse.json({
        page: 3,
        total_pages: 500,
        total_results: 10_000,
        results:
          new URL(request.url).searchParams.get("page") === "3"
            ? [
                {
                  id: 1,
                  name: "Hailee Steinfeld",
                  profile_path: "/hailee.jpg",
                  known_for_department: "Acting",
                  gender: 1,
                  adult: false,
                },
                { id: 2, name: "Not For Here", adult: true },
              ]
            : [],
      }),
    ),
  );

  const { body } = await gqlServer.executeOperation(
    {
      query: "{ tmdbPopularPeople(page: 3) { id name profileUrl profession } }",
    },
    { contextValue: gqlContext },
  );

  assert.ok(body.kind === "single");
  expect(body.singleResult.errors).toBeUndefined();
  expect(structuredClone(body.singleResult.data)).toStrictEqual({
    tmdbPopularPeople: [
      {
        id: "1",
        name: "Hailee Steinfeld",
        profileUrl: "https://image.tmdb.org/t/p/h632/hailee.jpg",
        profession: "Actress",
      },
    ],
  });
});
