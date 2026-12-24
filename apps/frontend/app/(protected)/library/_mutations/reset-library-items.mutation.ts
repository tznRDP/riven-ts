import { gql } from "@apollo/client";

import type {
  ResetLibraryItemsMutation,
  ResetLibraryItemsMutationVariables,
} from "./reset-library-items.mutation.typegen.ts";
import type { TypedDocumentNode } from "@apollo/client";

export const RESET_LIBRARY_ITEMS: TypedDocumentNode<
  ResetLibraryItemsMutation,
  ResetLibraryItemsMutationVariables
> = gql`
  mutation ResetLibraryItems($mediaItemIds: [ID!]!) {
    resetMediaItems(mediaItemIds: $mediaItemIds) {
      succeeded
      failed {
        id
        reason
      }
    }
  }
`;
