import type { TmdbMediaType } from "../datasource/tmdb.datasource.ts";
import type { Rating } from "@repo/util-plugin-sdk/dto/types/rating.type";

interface TmdbVotes {
  voteAverage?: number | null | undefined;
  voteCount?: number | null | undefined;
}

/**
 * TMDB's own user score for a movie or show, on its 0-10 scale.
 *
 * @returns The rating, linking to the title's TMDB page, or null when nobody has voted yet
 */
export function toTmdbRating(
  mediaType: TmdbMediaType,
  tmdbId: string,
  { voteAverage, voteCount }: TmdbVotes,
): Rating | null {
  if (!voteAverage || !voteCount) {
    return null;
  }

  return {
    logo: "tmdb.svg",
    score: voteAverage.toFixed(1),
    url: `https://www.themoviedb.org/${mediaType}/${tmdbId}`,
  };
}
