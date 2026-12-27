import { gql } from "@apollo/client";

import type {
  GetSearchTotalQuery,
  GetSearchTotalQueryVariables,
} from "./get-search-total.query.typegen.ts";
import type { TypedDocumentNode } from "@apollo/client";

export const GET_SEARCH_TOTAL: TypedDocumentNode<
  GetSearchTotalQuery,
  GetSearchTotalQueryVariables
> = gql`
  query GetSearchTotal($query: String!, $type: TMDBSearchType!) {
    tmdbSearch(query: $query) {
      total(type: $type)
    }
  }
`;
