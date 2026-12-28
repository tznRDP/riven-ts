import { createPubSub } from "@graphql-yoga/subscription";

import type { ItemRequest } from "@repo/util-plugin-sdk/dto/entities";
import type { ExternalIds } from "@repo/util-plugin-sdk/schemas/external-ids.type";
import type { UUID } from "node:crypto";

export const pubSub = createPubSub<{
  MEDIA_ITEM_STATE_CHANGED: [mediaItemId: UUID, mediaItemId: UUID];
  SEASON_UPDATED: [seasonId: UUID, seasonId: UUID];
  ITEM_REQUEST_CHANGED: [externalIdTopic: string, itemRequestId: UUID];
}>();

/**
 * Builds the `ITEM_REQUEST_CHANGED` topic IDs for each of the given external IDs, e.g. `tmdb:123`.
 */
export const getExternalIdTopics = ({ tmdbId, tvdbId, imdbId }: ExternalIds) =>
  [
    tmdbId && `tmdb:${tmdbId}`,
    tvdbId && `tvdb:${tvdbId}`,
    imdbId && `imdb:${imdbId}`,
  ].filter((topic) => typeof topic === "string");

/**
 * Publishes an `ITEM_REQUEST_CHANGED` event, which has the item's pages refresh, for a change to the item
 * that leaves its request as it was.
 */
export function publishItemRequestChange(itemRequest: ItemRequest) {
  for (const topic of getExternalIdTopics(itemRequest)) {
    pubSub.publish("ITEM_REQUEST_CHANGED", topic, itemRequest.id);
  }
}
