import { gql } from "@apollo/client";

import type {
  GetSearchStudiosQuery,
  GetSearchStudiosQueryVariables,
} from "./get-search-studios.query.typegen.ts";
import type { TypedDocumentNode } from "@apollo/client";

export const GET_SEARCH_STUDIOS: TypedDocumentNode<
  GetSearchStudiosQuery,
  GetSearchStudiosQueryVariables
> = gql`
  query GetSearchStudios($query: String!, $page: Int!) {
    tmdbSearch(query: $query) {
      studios(page: $page) {
        id
        name
        logoUrl
      }
    }
  }
`;
