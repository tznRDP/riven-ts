import { gql } from "@apollo/client";

import type {
  GetPersonCreditsQuery,
  GetPersonCreditsQueryVariables,
} from "./get-person-credits.query.typegen.ts";
import type { TypedDocumentNode } from "@apollo/client";

/** A further page of a person's credits in one role */
export const GET_PERSON_CREDITS: TypedDocumentNode<
  GetPersonCreditsQuery,
  GetPersonCreditsQueryVariables
> = gql`
  query GetPersonCredits($id: ID!, $role: TmdbCreditRole!, $page: Int!) {
    tmdbPerson(id: $id) {
      id
      credits(role: $role, page: $page) {
        roles
        item {
          id
          title
          posterUrl
          type
          year
          isRequestable
        }
      }
    }
  }
`;
