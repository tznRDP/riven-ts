import { gql } from "@apollo/client";

import type {
  GetDiscoverTotalQuery,
  GetDiscoverTotalQueryVariables,
} from "./get-discover-total.query.typegen.ts";
import type { TypedDocumentNode } from "@apollo/client";

export const GET_DISCOVER_TOTAL: TypedDocumentNode<
  GetDiscoverTotalQuery,
  GetDiscoverTotalQueryVariables
> = gql`
  query GetDiscoverTotal(
    $type: TopLevelMediaItemType!
    $filters: TmdbDiscoverFilters!
  ) {
    tmdbDiscoverTotal(type: $type, filters: $filters)
  }
`;
