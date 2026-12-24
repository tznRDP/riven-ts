import { MdblistAPI, plugin as mdblistPlugin } from "@repo/plugin-mdblist";
import { SeerrAPI, plugin as seerrPlugin } from "@repo/plugin-seerr";
import { IndexerBaseItem } from "@repo/util-plugin-sdk/dto/types/indexer-base-item.type";
import { IndexerData } from "@repo/util-plugin-sdk/dto/types/indexer-data.type";
import { DataSourceMap } from "@repo/util-plugin-sdk/utilities/datasource-map";

import { gql } from "@apollo/client";
import assert from "node:assert";
import { ObjectType } from "type-graphql";
import { describe, expect, vi } from "vitest";

import { it as baseIt } from "#__tests__/test-context.ts";

import type { ValidPlugin } from "#types/plugins.ts";
import type { IndexerDataResult } from "@repo/util-plugin-sdk/schemas/query-handlers/index";

@ObjectType({ implements: [IndexerData, IndexerBaseItem] })
class RatedIndexerData {}

const show = {
  id: "tvdb-id",
  tmdbId: "tmdb-id",
  title: "A Show",
  overview: "",
  genres: [],
  type: "show",
  status: "unknown",
  isRequestable: true,
  ratings: { tmdb: { logo: "tmdb.svg", score: "8.1", url: "https://tmdb" } },
} as const satisfies IndexerDataResult & { tmdbId: string };

const critics = { logo: "critics.svg", score: "94%", url: "https://rt" };
const audience = { logo: "audience.svg", score: "88%", url: "https://rt" };
const imdb = { logo: "imdb.svg", score: "8.4", url: "https://imdb" };

const it = baseIt
  .extend("getRottenTomatoesRatings", () =>
    vi.fn<SeerrAPI["getRottenTomatoesRatings"]>(async () =>
      Promise.resolve({
        rottenTomatoes: critics,
        rottenTomatoesAudience: audience,
      }),
    ),
  )
  .extend("getImdbRating", () =>
    vi.fn<MdblistAPI["getImdbRating"]>(async () => Promise.resolve(imdb)),
  )
  .extend("isSeerrEnabled", true)
  .extend(
    "plugins",
    ({ getRottenTomatoesRatings, getImdbRating, isSeerrEnabled }) => {
      const createPlugin = (
        name: symbol,
        overrides: Partial<ValidPlugin["config"]>,
        dataSources = new DataSourceMap(),
      ): [symbol, ValidPlugin] => [
        name,
        {
          status: "valid",
          dataSources,
          config: {
            name,
            version: "1.0.0",
            resolvers: [],
            hooks: {},
            settingsSchema: undefined as never,
            validator: async () => Promise.resolve(true),
            ...overrides,
          },
        },
      ];

      const seerr = new DataSourceMap();
      const mdblist = new DataSourceMap();

      seerr.set(SeerrAPI as never, { getRottenTomatoesRatings } as never);
      mdblist.set(MdblistAPI as never, { getImdbRating } as never);

      return new Map([
        createPlugin(Symbol("indexer"), {
          queryHandlers: {
            search: {
              type: RatedIndexerData as never,
              mediaTypes: ["show"],
              handler: async () => Promise.resolve([show]),
            },
          },
        }),
        createPlugin(mdblistPlugin.name, {}, mdblist),
        ...(isSeerrEnabled ? [createPlugin(seerrPlugin.name, {}, seerr)] : []),
      ]);
    },
  )
  .extend(
    "queryRatings",
    ({ gqlContext, gqlServer, plugins }) =>
      async (fields: string) => {
        const { body } = await gqlServer.executeOperation(
          {
            query: gql`
              query Ratings {
                search(query: "show") {
                  results {
                    item {
                      ratings {
                        ${fields}
                      }
                    }
                  }
                }
              }
            `,
          },
          { contextValue: { ...gqlContext, plugins } },
        );

        assert.ok(body.kind === "single");
        expect(body.singleResult.errors).toBeUndefined();

        return body.singleResult.data?.["search"];
      },
  );

const found = (ratings: object) => ({ results: [{ item: { ratings } }] });

it("adds the critics' and the audience's scores, from one lookup by TMDB ID", async ({
  queryRatings,
  getRottenTomatoesRatings,
}) => {
  await expect(
    queryRatings("rottenTomatoes { score } rottenTomatoesAudience { score }"),
  ).resolves.toMatchObject(
    found({
      rottenTomatoes: { score: "94%" },
      rottenTomatoesAudience: { score: "88%" },
    }),
  );

  expect(getRottenTomatoesRatings).toHaveBeenCalledExactlyOnceWith(
    "show",
    "tmdb-id",
  );
});

it("only looks up the scores that are asked for", async ({
  queryRatings,
  getRottenTomatoesRatings,
  getImdbRating,
}) => {
  await expect(queryRatings("tmdb { score }")).resolves.toMatchObject(
    found({ tmdb: { score: "8.1" } }),
  );

  expect(getRottenTomatoesRatings).not.toHaveBeenCalled();
  expect(getImdbRating).not.toHaveBeenCalled();

  await expect(queryRatings("imdb { score }")).resolves.toMatchObject(
    found({ imdb: { score: "8.4" } }),
  );

  expect(getRottenTomatoesRatings).not.toHaveBeenCalled();
  expect(getImdbRating).toHaveBeenCalledExactlyOnceWith("show", "tvdb-id");
});

it("goes without the scores when the lookup fails", async ({
  queryRatings,
  getRottenTomatoesRatings,
}) => {
  getRottenTomatoesRatings.mockRejectedValue(new Error("Seerr is down"));

  await expect(
    queryRatings(
      "tmdb { score } rottenTomatoes { score } rottenTomatoesAudience { score }",
    ),
  ).resolves.toMatchObject(
    found({
      tmdb: { score: "8.1" },
      rottenTomatoes: null,
      rottenTomatoesAudience: null,
    }),
  );
});

describe("without the Seerr plugin", () => {
  it.override({ isSeerrEnabled: false });

  it("has no Rotten Tomatoes scores", async ({ queryRatings }) => {
    await expect(
      queryRatings("rottenTomatoes { score }"),
    ).resolves.toMatchObject(found({ rottenTomatoes: null }));
  });
});
