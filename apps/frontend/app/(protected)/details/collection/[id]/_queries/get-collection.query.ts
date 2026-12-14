import { gql } from "@apollo/client";

import type {
  GetCollectionQuery,
  GetCollectionQueryVariables,
} from "./get-collection.query.typegen.ts";
import type { TypedDocumentNode } from "@apollo/client";

export const GET_COLLECTION: TypedDocumentNode<
  GetCollectionQuery,
  GetCollectionQueryVariables
> = gql`
  query GetCollection($id: ID!) {
    tmdbCollection(id: $id) {
      id
      name
      overview
      posterUrl
      backdropUrl
      movies {
        id
        title
        posterUrl
        type
        year
        isRequestable
      }
    }
  }
`;
