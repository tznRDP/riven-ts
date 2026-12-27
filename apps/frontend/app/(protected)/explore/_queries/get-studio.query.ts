import { gql } from "@apollo/client";

import type {
  GetStudioQuery,
  GetStudioQueryVariables,
} from "./get-studio.query.typegen.ts";
import type { TypedDocumentNode } from "@apollo/client";

export const GET_STUDIO: TypedDocumentNode<
  GetStudioQuery,
  GetStudioQueryVariables
> = gql`
  query GetStudio($id: ID!) {
    tmdbStudio(id: $id) {
      id
      name
    }
  }
`;
