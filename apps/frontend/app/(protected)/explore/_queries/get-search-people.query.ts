import { gql } from "@apollo/client";

import type {
  GetSearchPeopleQuery,
  GetSearchPeopleQueryVariables,
} from "./get-search-people.query.typegen.ts";
import type { TypedDocumentNode } from "@apollo/client";

export const GET_SEARCH_PEOPLE: TypedDocumentNode<
  GetSearchPeopleQuery,
  GetSearchPeopleQueryVariables
> = gql`
  query GetSearchPeople($query: String!, $page: Int!) {
    tmdbSearch(query: $query) {
      people(page: $page) {
        id
        name
        profileUrl
        profession
      }
    }
  }
`;
