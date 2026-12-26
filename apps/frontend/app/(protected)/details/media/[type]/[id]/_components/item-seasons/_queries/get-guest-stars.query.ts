import { gql } from "@apollo/client";

import type {
  GetGuestStarsQuery,
  GetGuestStarsQueryVariables,
} from "./get-guest-stars.query.typegen.ts";
import type { TypedDocumentNode } from "@apollo/client";

export const GET_GUEST_STARS: TypedDocumentNode<
  GetGuestStarsQuery,
  GetGuestStarsQueryVariables
> = gql`
  query GetGuestStars(
    $id: ID!
    $seasonNumber: Int!
    $episodeNumber: Int!
    $language: String!
  ) {
    tmdbItem(id: $id, type: show) {
      id
      type
      season(number: $seasonNumber) {
        id
        episode(number: $episodeNumber) {
          id
          guestStars(language: $language) {
            id
            name
          }
        }
      }
    }
  }
`;
