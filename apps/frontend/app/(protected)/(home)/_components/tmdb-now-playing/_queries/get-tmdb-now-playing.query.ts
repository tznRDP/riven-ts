import { gql } from "@apollo/client";

import type {
  GetTmdbNowPlayingQuery,
  GetTmdbNowPlayingQueryVariables,
} from "./get-tmdb-now-playing.query.typegen.ts";
import type { TypedDocumentNode } from "@apollo/client";

export const GET_TMDB_NOW_PLAYING: TypedDocumentNode<
  GetTmdbNowPlayingQuery,
  GetTmdbNowPlayingQueryVariables
> = gql`
  query GetTmdbNowPlaying($locale: String!) {
    tmdbNowPlaying {
      id
      title
      overview
      backdropUrl
      genres {
        id
        name
      }
      seasonLabel
      releaseDate
      language
      certification(locale: $locale)
      logo(width: 500) {
        aspectRatio
        height
        width
        url
      }
      ratings {
        rottenTomatoes {
          logo
          score
          url
        }
        rottenTomatoesAudience {
          logo
          score
          url
        }
      }
      type
    }
  }
`;
