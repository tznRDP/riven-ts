import { gql } from "@apollo/client";

import type {
  RetryLibraryItemsMutation,
  RetryLibraryItemsMutationVariables,
} from "./retry-library-items.mutation.typegen.ts";
import type { TypedDocumentNode } from "@apollo/client";

export const RETRY_LIBRARY_ITEMS: TypedDocumentNode<
  RetryLibraryItemsMutation,
  RetryLibraryItemsMutationVariables
> = gql`
  mutation RetryLibraryItems($mediaItemIds: [ID!]!) {
    retryMediaItems(mediaItemIds: $mediaItemIds) {
      succeeded
      failed {
        id
        reason
      }
    }
  }
`;
