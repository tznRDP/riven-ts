"use cache";

import { cacheLife } from "next/cache";

import { query } from "#lib/graphql/service-client.ts";

import { GET_ITEM_SEASONS } from "../../item-seasons/_queries/get-item-seasons.query.ts";
import { findNextEpisode } from "../_utilities/find-next-episode.ts";

import type { NextEpisode } from "../_utilities/find-next-episode.ts";

/**
 * Looks up the episode TMDB says a show has next among the show's seasons.
 *
 * @param showId The TVDB ID of the show
 * @returns The episode's season and number, or `null` if it isn't there
 */
export async function fetchNextEpisode(
  showId: string,
  nextEpisode: NextEpisode,
) {
  cacheLife("hours");

  const { data, error } = await query({
    query: GET_ITEM_SEASONS,
    variables: { id: showId },
  });

  if (error) {
    throw error;
  }

  return findNextEpisode(data?.tmdbItem.seasons ?? [], nextEpisode);
}
