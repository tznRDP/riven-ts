import { gql } from "@apollo/client";

import type {
  GetPeopleAmongResultsQuery,
  GetPeopleAmongResultsQueryVariables,
} from "./get-people-among-results.query.typegen.ts";
import type { TypedDocumentNode } from "@apollo/client";

/** The people TMDB has among the movies and shows on a page of search results, which `search` leaves out */
export const GET_PEOPLE_AMONG_RESULTS: TypedDocumentNode<
  GetPeopleAmongResultsQuery,
  GetPeopleAmongResultsQueryVariables
> = gql`
  query GetPeopleAmongResults($query: String!, $page: Int!) {
    tmdbSearch(query: $query) {
      peopleAmongTitles(page: $page) {
        position
        person {
          id
          name
          profileUrl
          profession
        }
      }
    }
  }
`;
