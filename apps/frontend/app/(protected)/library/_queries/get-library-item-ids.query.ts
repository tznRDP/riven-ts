import { gql } from "@apollo/client";

import type {
  GetLibraryItemIdsQuery,
  GetLibraryItemIdsQueryVariables,
} from "./get-library-item-ids.query.typegen.ts";
import type { TypedDocumentNode } from "@apollo/client";

export const GET_LIBRARY_ITEM_IDS: TypedDocumentNode<
  GetLibraryItemIdsQuery,
  GetLibraryItemIdsQueryVariables
> = gql`
  query GetLibraryItemIds(
    $search: String
    $type: [MediaItemType!]
    $state: [MediaItemState!]
  ) {
    mediaItemIds(search: $search, type: $type, state: $state)
  }
`;
