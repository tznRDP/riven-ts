import { gql } from "@apollo/client";

import type {
  GetTmdbDiscoverQuery,
  GetTmdbDiscoverQueryVariables,
} from "./get-tmdb-discover.query.typegen.ts";
import type { TypedDocumentNode } from "@apollo/client";

export const GET_TMDB_DISCOVER: TypedDocumentNode<
  GetTmdbDiscoverQuery,
  GetTmdbDiscoverQueryVariables
> = gql`
  query GetTmdbDiscover(
    $type: TopLevelMediaItemType!
    $isUpcoming: Boolean
    $genreId: ID
    $page: Int
  ) {
    tmdbDiscover(
      type: $type
      isUpcoming: $isUpcoming
      genreId: $genreId
      page: $page
    ) {
      id
      title
      posterUrl
      type
      year
      isRequestable
    }
  }
`;
