import { HttpResponse } from "msw/http";

import { GET_PACK_SOURCE } from "#app/(protected)/details/media/[type]/[id]/_components/source-file/_queries/get-pack-source.query.ts";
import { api } from "#mocks/graphql.ts";

import type { GetPackSourceQuery } from "#app/(protected)/details/media/[type]/[id]/_components/source-file/_queries/get-pack-source.query.typegen.ts";

type PackShow = Extract<
  GetPackSourceQuery["mediaItemById"],
  { __typename: "Show" }
>;

/**
 * Answers the lookups of the release a show was grabbed in, and the files its
 * episodes got from it, with whichever of `shows` was asked about.
 */
export const createPackSourceHandler = (shows: PackShow[]) =>
  api.query(GET_PACK_SOURCE, ({ variables }) => {
    const show = shows.find(({ id }) => id === variables.id);

    if (!show) {
      return HttpResponse.json({
        errors: [{ message: `No media item with the ID ${variables.id}` }],
      });
    }

    return HttpResponse.json({
      data: { mediaItemById: show } satisfies GetPackSourceQuery,
    });
  });
