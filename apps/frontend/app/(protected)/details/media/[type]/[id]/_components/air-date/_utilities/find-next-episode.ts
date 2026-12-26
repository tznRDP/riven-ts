import { DateTime } from "luxon";

interface Season {
  number: number;
  episodes: { number: number; airDate?: string | null | undefined }[];
}

/** An episode by its numbers, and the day it airs. */
export interface NextEpisode {
  seasonNumber: number;
  episodeNumber: number;
  airDate: string | null;
}

/** The day a date from one of the databases is, wherever the server is. */
const toDay = (date: string) =>
  DateTime.fromISO(date, { zone: "utc" }).startOf("day");

/** Whether two dates are the same day, give or take one: the databases can be a time zone apart. */
const isAroundSameDay = (first: string, second: string) =>
  Math.abs(toDay(first).diff(toDay(second), "days").days) <= 1;

/**
 * Finds the episode TMDB says a show has next among the show's seasons. Those
 * are TVDB's, which numbers some shows differently: anime often has a season
 * per part there, and a single long one on TMDB. So it's the episode with the
 * same numbers, unless that one airs on another day, or else the one that airs
 * the same day.
 *
 * @returns The episode's season and number, or `null` if it isn't there
 */
export function findNextEpisode(
  seasons: Season[],
  { seasonNumber, episodeNumber, airDate }: NextEpisode,
) {
  const episodes = seasons.flatMap((season) =>
    season.episodes.map((episode) => ({
      season: season.number,
      episode: episode.number,
      airDate: episode.airDate ?? null,
    })),
  );

  const found =
    episodes.find(
      (candidate) =>
        candidate.season === seasonNumber &&
        candidate.episode === episodeNumber &&
        (!candidate.airDate ||
          !airDate ||
          isAroundSameDay(candidate.airDate, airDate)),
    ) ??
    episodes.find(
      (candidate) =>
        candidate.season > 0 &&
        candidate.airDate !== null &&
        airDate !== null &&
        toDay(candidate.airDate).equals(toDay(airDate)),
    );

  return found ? { season: found.season, episode: found.episode } : null;
}
