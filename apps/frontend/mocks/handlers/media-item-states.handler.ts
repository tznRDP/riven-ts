import { HttpResponse } from "msw/http";

import { GET_MEDIA_ITEM_STATES } from "#components/providers/media-item-states/_queries/get-media-item-states.query.ts";
import { api } from "#mocks/graphql.ts";

import type { GetMediaItemStatesQuery } from "#components/providers/media-item-states/_queries/get-media-item-states.query.typegen.ts";

/**
 * Answers the lookups that mark posters with their state: with whichever of
 * `libraryItems` were asked about, so by default nothing is in the library.
 */
export const createMediaItemStatesHandler = (
  libraryItems: GetMediaItemStatesQuery["mediaItemsByExternalIds"] = [],
) =>
  api.query(GET_MEDIA_ITEM_STATES, ({ variables }) => {
    const requested = new Set(
      [variables.items].flat().map(({ id, type }) => `${type}:${id}`),
    );

    return HttpResponse.json({
      data: {
        mediaItemsByExternalIds: libraryItems.filter((item) =>
          requested.has(`${item.type}:${item.primaryExternalId}`),
        ),
      },
    });
  });
