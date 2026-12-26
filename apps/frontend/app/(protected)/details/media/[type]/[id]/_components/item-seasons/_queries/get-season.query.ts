import { gql } from "@apollo/client";

import { SEASON_IN_LIBRARY_FRAGMENT } from "./season-in-library.fragment.ts";

import type {
  GetSeasonQuery,
  GetSeasonQueryVariables,
} from "./get-season.query.typegen.ts";
import type { TypedDocumentNode } from "@apollo/client";

/** One of a show's seasons and its episodes, and what the library has of them. */
export const GET_SEASON: TypedDocumentNode<
  GetSeasonQuery,
  GetSeasonQueryVariables
> = gql`
  query GetSeason($id: ID!, $tvdbId: String!, $number: Int!) {
    tmdbItem(id: $id, type: show) {
      id
      type
      season(number: $number) {
        id
        number
        title
        overview
        episodes {
          id
          number
          title
          overview
          airDate
          runtime
          posterUrl
        }
      }
    }
    itemRequestByExternalIds(tvdbId: $tvdbId) {
      id
      seasons
      mediaItem(type: season, seasonNumber: $number) {
        ... on Season {
          ...SeasonInLibrary @unmask
        }
      }
    }
  }

  ${SEASON_IN_LIBRARY_FRAGMENT}
`;
