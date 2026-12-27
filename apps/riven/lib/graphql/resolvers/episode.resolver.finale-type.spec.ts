import { plugin as tvdbPlugin, TvdbAPI } from "@repo/plugin-tvdb";
import { Episode } from "@repo/util-plugin-sdk/dto/entities";
import { DataSourceMap } from "@repo/util-plugin-sdk/utilities/datasource-map";

import { gql } from "@apollo/client";
import { RequestContext } from "@mikro-orm/core";
import { expect, vi } from "vitest";

import { it as baseIt } from "#__tests__/test-context.ts";

import type { ValidPluginMap } from "#types/plugins.ts";
import type {
  GetFinaleTypesQuery,
  GetFinaleTypesQueryVariables,
} from "./episode.resolver.finale-type.spec.typegen.ts";
import type { TypedDocumentNode } from "@apollo/client";

const GET_FINALE_TYPES: TypedDocumentNode<
  GetFinaleTypesQuery,
  GetFinaleTypesQueryVariables
> = gql`
  query GetFinaleTypes($id: ID!) {
    mediaItemById(id: $id) {
      __typename
      ... on Season {
        episodes {
          number
          finaleType
        }
      }
    }
  }
`;

const it = baseIt
  .extend("getFinaleType", () =>
    vi.fn<TvdbAPI["getFinaleType"]>(async () => Promise.resolve("season")),
  )
  .extend("plugins", ({ getFinaleType }): ValidPluginMap => {
    const dataSources = new DataSourceMap();

    dataSources.set(TvdbAPI as never, { getFinaleType } as never);

    return new Map([
      [tvdbPlugin.name, { status: "valid", config: tvdbPlugin, dataSources }],
    ]);
  })
  .extend(
    "getFinales",
    ({ orm, gqlContext, gqlServer, season }) =>
      async (plugins: ValidPluginMap) => {
        const { body } = await RequestContext.create(orm.em, async () =>
          gqlServer.executeOperation<
            GetFinaleTypesQuery,
            GetFinaleTypesQueryVariables
          >(
            { query: GET_FINALE_TYPES, variables: { id: season.id } },
            { contextValue: { ...gqlContext, plugins } },
          ),
        );

        expect.assert(body.kind === "single");
        expect(body.singleResult.errors).toBeUndefined();

        const item = body.singleResult.data?.mediaItemById;

        expect.assert(item?.__typename === "Season");

        return item.episodes
          .filter(({ finaleType }) => finaleType)
          .map(({ number, finaleType }) => ({ number, finaleType }));
      },
  );

it("asks TVDB about the last episode of a season, and not about the others", async ({
  getFinales,
  getFinaleType,
  plugins,
  season,
}) => {
  await expect(getFinales(plugins)).resolves.toStrictEqual([
    { number: 10, finaleType: "season" },
  ]);

  expect(getFinaleType).toHaveBeenCalledExactlyOnceWith(
    season.tvdbId,
    season.number,
    10,
  );
});

it("doesn't ask TVDB about specials", async ({
  em,
  getFinales,
  getFinaleType,
  plugins,
  season,
}) => {
  await em.nativeUpdate(Episode, { season }, { isSpecial: true });

  await expect(getFinales(plugins)).resolves.toStrictEqual([]);

  expect(getFinaleType).not.toHaveBeenCalled();
});

it("does without the finales when TVDB fails, or isn't there", async ({
  getFinales,
  getFinaleType,
  plugins,
}) => {
  getFinaleType.mockRejectedValue(new Error("TVDB is down"));

  await expect(getFinales(plugins)).resolves.toStrictEqual([]);
  await expect(getFinales(new Map())).resolves.toStrictEqual([]);
});
