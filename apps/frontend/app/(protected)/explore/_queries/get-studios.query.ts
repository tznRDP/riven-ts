import { gql } from "@apollo/client";

import type {
  GetStudiosQuery,
  GetStudiosQueryVariables,
} from "./get-studios.query.typegen.ts";
import type { TypedDocumentNode } from "@apollo/client";

export const GET_STUDIOS: TypedDocumentNode<
  GetStudiosQuery,
  GetStudiosQueryVariables
> = gql`
  query GetStudios {
    tmdbWellKnownStudios {
      id
      name
      logoUrl
    }
  }
`;
