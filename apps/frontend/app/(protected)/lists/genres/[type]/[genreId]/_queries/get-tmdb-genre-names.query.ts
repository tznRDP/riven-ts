import { gql } from "@apollo/client";

import type {
  GetTmdbGenreNamesQuery,
  GetTmdbGenreNamesQueryVariables,
} from "./get-tmdb-genre-names.query.typegen.ts";
import type { TypedDocumentNode } from "@apollo/client";

export const GET_TMDB_GENRE_NAMES: TypedDocumentNode<
  GetTmdbGenreNamesQuery,
  GetTmdbGenreNamesQueryVariables
> = gql`
  query GetTmdbGenreNames($type: TopLevelMediaItemType!) {
    tmdbGenres(type: $type) {
      id
      name
    }
  }
`;
