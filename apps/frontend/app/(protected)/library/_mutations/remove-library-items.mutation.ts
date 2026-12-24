import { gql } from "@apollo/client";

import type {
  RemoveLibraryItemsMutation,
  RemoveLibraryItemsMutationVariables,
} from "./remove-library-items.mutation.typegen.ts";
import type { TypedDocumentNode } from "@apollo/client";

export const REMOVE_LIBRARY_ITEMS: TypedDocumentNode<
  RemoveLibraryItemsMutation,
  RemoveLibraryItemsMutationVariables
> = gql`
  mutation RemoveLibraryItems($mediaItemIds: [ID!]!) {
    removeMediaItems(mediaItemIds: $mediaItemIds) {
      succeeded
      failed {
        id
        reason
      }
    }
  }
`;
