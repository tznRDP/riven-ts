import { DataSourceHTTPError } from "@repo/util-plugin-sdk";
import { StatusCodes } from "@repo/util-plugin-sdk/utilities/status-codes";

import {
  episodeCreditsToCastMembers,
  episodeCreditsToGuestStars,
} from "./to-cast-members.ts";

import type { TmdbAPI } from "../datasource/tmdb.datasource.ts";
import type { IndexerEpisode } from "@repo/util-plugin-sdk/dto/types/indexer-episode.type";

type CreditedEpisode = Pick<
  IndexerEpisode,
  "id" | "rootId" | "seasonNumber" | "number"
>;

/**
 * Retrieves the credits of an episode.
 *
 * The episode is looked up by its TVDB ID, falling back to its show's TVDB ID
 * and season/episode numbers if TMDB doesn't have that TVDB ID.
 *
 * @returns The episode's credits, or `null` if TMDB doesn't have the episode
 */
async function getEpisodeCredits(
  api: TmdbAPI,
  episode: CreditedEpisode,
  language: string,
) {
  const tmdbEpisode = await api.getEpisodeFromTvdbId(episode.id);
  const showId =
    tmdbEpisode?.show_id.toString() ??
    (await api.getShowTmdbIdFromTvdbId(episode.rootId));

  if (!showId) {
    return null;
  }

  try {
    return await api.getLocalisedEpisodeCredits(
      showId,
      tmdbEpisode?.season_number ?? episode.seasonNumber,
      tmdbEpisode?.episode_number ?? episode.number,
      language,
    );
  } catch (error) {
    if (
      error instanceof DataSourceHTTPError &&
      error.response.status === StatusCodes.NOT_FOUND.valueOf()
    ) {
      return null;
    }

    throw error;
  }
}

/**
 * Retrieves the cast and guest stars of an episode.
 *
 * @returns The episode's cast, or `null` if TMDB doesn't have the episode
 */
export async function getEpisodeCast(
  api: TmdbAPI,
  episode: CreditedEpisode,
  language: string,
) {
  const credits = await getEpisodeCredits(api, episode, language);

  return credits && episodeCreditsToCastMembers(credits);
}

/**
 * Retrieves the guest stars of an episode, without its main cast.
 *
 * @returns The guest stars, or `null` if it has none or TMDB doesn't have the episode
 */
export async function getEpisodeGuestStars(
  api: TmdbAPI,
  episode: CreditedEpisode,
  language: string,
) {
  const credits = await getEpisodeCredits(api, episode, language);

  return credits && episodeCreditsToGuestStars(credits);
}
