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
    $filters: TmdbDiscoverFilters! = {}
    $page: Int! = 1
  ) {
    tmdbDiscover(type: $type, filters: $filters, page: $page) {
      id
      title
      posterUrl
      type
      year
      isRequestable
    }
  }
`;
