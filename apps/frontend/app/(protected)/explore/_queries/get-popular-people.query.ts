import { gql } from "@apollo/client";

import type {
  GetPopularPeopleQuery,
  GetPopularPeopleQueryVariables,
} from "./get-popular-people.query.typegen.ts";
import type { TypedDocumentNode } from "@apollo/client";

export const GET_POPULAR_PEOPLE: TypedDocumentNode<
  GetPopularPeopleQuery,
  GetPopularPeopleQueryVariables
> = gql`
  query GetPopularPeople($page: Int!) {
    tmdbPopularPeople(page: $page) {
      id
      name
      profileUrl
      profession
    }
  }
`;
