import { gql } from "@apollo/client";

import type {
  GetPersonQuery,
  GetPersonQueryVariables,
} from "./get-person.query.typegen.ts";
import type { TypedDocumentNode } from "@apollo/client";

/** A person's profile, with the first page of their credits in each role */
export const GET_PERSON: TypedDocumentNode<
  GetPersonQuery,
  GetPersonQueryVariables
> = gql`
  query GetPerson($id: ID!) {
    tmdbPerson(id: $id) {
      id
      name
      biography
      birthday
      deathday
      placeOfBirth
      profileUrl
      backdropUrls
      knownForDepartment
      profession
      imdbId
      castCount: creditCount(role: cast)
      crewCount: creditCount(role: crew)
      cast: credits(role: cast) {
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
      crew: credits(role: crew) {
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
