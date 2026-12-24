import { gql } from "@apollo/client";

import type {
  GetTmdbGenresQuery,
  GetTmdbGenresQueryVariables,
} from "./get-tmdb-genres.query.typegen.ts";
import type { TypedDocumentNode } from "@apollo/client";

export const GET_TMDB_GENRES: TypedDocumentNode<
  GetTmdbGenresQuery,
  GetTmdbGenresQueryVariables
> = gql`
  query GetTmdbGenres($type: TopLevelMediaItemType!) {
    tmdbGenres(type: $type) {
      id
      name
      backdropUrl
    }
  }
`;
