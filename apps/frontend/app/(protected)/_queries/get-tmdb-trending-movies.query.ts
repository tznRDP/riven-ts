import { gql } from "@apollo/client";

import type {
  GetTmdbTrendingMoviesQuery,
  GetTmdbTrendingMoviesQueryVariables,
} from "./get-tmdb-trending-movies.query.typegen.ts";
import type { TypedDocumentNode } from "@apollo/client";

export const GET_TMDB_TRENDING_MOVIES: TypedDocumentNode<
  GetTmdbTrendingMoviesQuery,
  GetTmdbTrendingMoviesQueryVariables
> = gql`
  query GetTmdbTrendingMovies(
    $timeWindow: TMDBTrendingTimeWindow!
    $page: Int! = 1
  ) {
    tmdbTrendingMovies(timeWindow: $timeWindow, page: $page) {
      id
      title
      posterUrl
      type
      year
      isRequestable
    }
  }
`;
