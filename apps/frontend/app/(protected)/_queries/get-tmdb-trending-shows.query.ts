import { gql } from "@apollo/client";

import type {
  GetTmdbTrendingShowsQuery,
  GetTmdbTrendingShowsQueryVariables,
} from "./get-tmdb-trending-shows.query.typegen.ts";
import type { TypedDocumentNode } from "@apollo/client";

export const GET_TMDB_TRENDING_SHOWS: TypedDocumentNode<
  GetTmdbTrendingShowsQuery,
  GetTmdbTrendingShowsQueryVariables
> = gql`
  query GetTmdbTrendingShows(
    $timeWindow: TMDBTrendingTimeWindow!
    $page: Int! = 1
  ) {
    tmdbTrendingShows(timeWindow: $timeWindow, page: $page) {
      id
      title
      posterUrl
      type
      year
      isRequestable
    }
  }
`;
