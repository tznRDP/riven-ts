import { HttpResponse } from "msw/http";

import { GET_PACK_SOURCE } from "#app/(protected)/details/media/[type]/[id]/_components/source-file/_queries/get-pack-source.query.ts";
import { api } from "#mocks/graphql.ts";

import type { GetPackSourceQuery } from "#app/(protected)/details/media/[type]/[id]/_components/source-file/_queries/get-pack-source.query.typegen.ts";

type PackItem = Extract<
  GetPackSourceQuery["mediaItemById"],
  { __typename: "Show" | "Season" }
>;

/**
 * Answers the lookups of the release a show or season was grabbed in, and the
 * files its episodes got from it, with whichever of `items` was asked about.
 */
export const createPackSourceHandler = (items: PackItem[]) =>
  api.query(GET_PACK_SOURCE, ({ variables }) => {
    const item = items.find(({ id }) => id === variables.id);

    if (!item) {
      return HttpResponse.json({
        errors: [{ message: `No media item with the ID ${variables.id}` }],
      });
    }

    return HttpResponse.json({
      data: { mediaItemById: item } satisfies GetPackSourceQuery,
    });
  });
