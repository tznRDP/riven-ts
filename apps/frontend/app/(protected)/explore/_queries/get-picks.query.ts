import { gql } from "@apollo/client";

import type {
  GetPicksQuery,
  GetPicksQueryVariables,
} from "./get-picks.query.typegen.ts";
import type { TypedDocumentNode } from "@apollo/client";

/** Titles with everything to show one of them large, unlike the ones for a list of cards */
export const GET_PICKS: TypedDocumentNode<
  GetPicksQuery,
  GetPicksQueryVariables
> = gql`
  query GetPicks(
    $type: TopLevelMediaItemType!
    $filters: TmdbDiscoverFilters!
    $page: Int! = 1
  ) {
    tmdbDiscover(type: $type, filters: $filters, page: $page) {
      id
      title
      posterUrl
      type
      year
      isRequestable
      overview
      backdropUrl
      genres {
        name
      }
    }
  }
`;
