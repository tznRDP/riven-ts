"use cache";

import { cacheLife } from "next/cache";

import { query } from "#lib/graphql/service-client.ts";

import { GET_ITEM_SEASONS } from "../_queries/get-item-seasons.query";

/**
 * Fetches a show's seasons, and how many episodes each has.
 *
 * @param showId The TVDB ID of the show
 */
export async function fetchItemSeasons(showId: string) {
  cacheLife("days");

  const { data, error } = await query({
    query: GET_ITEM_SEASONS,
    variables: { id: showId },
  });

  if (error) {
    throw error;
  }

  return (
    data?.tmdbItem.seasons?.map(({ episodes, id, number, posterUrl }) => ({
      id,
      number,
      posterUrl,
      episodeCount: episodes.length,
    })) ?? null
  );
}
