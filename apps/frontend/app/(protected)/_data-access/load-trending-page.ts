import { interleave } from "#lib/utils/interleave.ts";

import { GET_TMDB_TRENDING_MOVIES } from "../_queries/get-tmdb-trending-movies.query.ts";
import { GET_TMDB_TRENDING_SHOWS } from "../_queries/get-tmdb-trending-shows.query.ts";

import type { TmdbTrendingTimeWindow } from "#app/_types/__generated__/graphql.ts";
import type { query } from "#lib/graphql/client.ts";
import type { TitleType } from "../_utilities/title-types.ts";

/**
 * A page of the movies and shows trending on TMDB, taking turns when a list
 * has both.
 *
 * @param runQuery The client to ask Riven with: the viewer's own, or the shared one inside `"use cache"`
 */
export async function loadTrendingPage(
  runQuery: typeof query,
  { type, timeWindow }: { type: TitleType; timeWindow: TmdbTrendingTimeWindow },
  page = 1,
) {
  const variables = { timeWindow, page };
  const [movies, shows] = await Promise.all([
    type === "show"
      ? null
      : runQuery({ query: GET_TMDB_TRENDING_MOVIES, variables }),
    type === "movie"
      ? null
      : runQuery({ query: GET_TMDB_TRENDING_SHOWS, variables }),
  ]);

  return interleave([
    movies?.data?.tmdbTrendingMovies ?? [],
    shows?.data?.tmdbTrendingShows ?? [],
  ]);
}
