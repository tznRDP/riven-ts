import { HttpResponse, http } from "msw/http";
import assert from "node:assert";
import { expect } from "vitest";

import { it as baseIt } from "../../__tests__/tmdb.test-context.ts";
import { wellKnownStudioIds } from "../../utilities/well-known-studios.ts";

const it = baseIt.extend(
  "execute",
  ({ gqlContext, gqlServer }) =>
    async (source: string) => {
      const { body } = await gqlServer.executeOperation(
        { query: source },
        { contextValue: gqlContext },
      );

      assert.ok(body.kind === "single");

      return structuredClone(body.singleResult);
    },
);

it("looks up a studio, with its logo made for a dark background", async ({
  execute,
  server,
}) => {
  server.use(
    http.get("**/company/41077", () =>
      HttpResponse.json({ id: 41_077, name: "A24", logo_path: "/a24.png" }),
    ),
  );

  await expect(
    execute('{ tmdbStudio(id: "41077") { id name logoUrl } }'),
  ).resolves.toMatchObject({
    data: {
      tmdbStudio: {
        id: "41077",
        name: "A24",
        logoUrl:
          "https://image.tmdb.org/t/p/w780_filter(duotone,ffffff,bababa)/a24.png",
      },
    },
  });
});

it("lists the well-known studios in their set order, without one that can't be looked up", async ({
  execute,
  server,
}) => {
  const [missingId, ...otherIds] = wellKnownStudioIds;

  server.use(
    http.get("**/company/:id", ({ params: { id } }) =>
      id === missingId
        ? HttpResponse.json(null, { status: 404 })
        : HttpResponse.json({ id: Number(id), name: "A studio" }),
    ),
  );

  const { data, errors } = await execute("{ tmdbWellKnownStudios { id } }");

  expect(errors).toBeUndefined();
  expect(data).toStrictEqual({
    tmdbWellKnownStudios: otherIds.map((id) => ({ id })),
  });
});

it("fails when no studio can be looked up", async ({ execute, server }) => {
  server.use(
    http.get("**/company/:id", () => HttpResponse.json(null, { status: 401 })),
  );

  const { errors } = await execute("{ tmdbWellKnownStudios { id } }");

  expect(errors).toHaveLength(1);
});
