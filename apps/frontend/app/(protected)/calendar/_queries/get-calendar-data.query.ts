import { gql } from "@apollo/client";

import type {
  GetCalendarDataQuery,
  GetCalendarDataQueryVariables,
} from "./get-calendar-data.query.typegen";
import type { TypedDocumentNode } from "@apollo/client";

export const GET_CALENDAR_DATA: TypedDocumentNode<
  GetCalendarDataQuery,
  GetCalendarDataQueryVariables
> = gql`
  query GetCalendarData($from: DateTimeISO!, $to: DateTimeISO!) {
    calendar(from: $from, to: $to) {
      ... on MediaItem {
        id
        title
        releaseDate
        type
        primaryExternalId
        state
      }

      ... on Movie {
        genres
        posterPath
      }

      ... on Show {
        posterPath
      }

      ... on Season {
        number
        totalEpisodes
        show {
          id
          title
          posterPath
        }
      }

      ... on Episode {
        number
        seasonNumber
        finaleType
        show {
          id
          title
          posterPath
        }
      }
    }
  }
`;
