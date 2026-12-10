import { gql } from "@apollo/client";

import type {
  GetMediaItemStatesQuery,
  GetMediaItemStatesQueryVariables,
} from "./get-media-item-states.query.typegen";
import type { TypedDocumentNode } from "@apollo/client";

export const GET_MEDIA_ITEM_STATES: TypedDocumentNode<
  GetMediaItemStatesQuery,
  GetMediaItemStatesQueryVariables
> = gql`
  query GetMediaItemStates($items: [MediaItemExternalIdInput!]!) {
    mediaItemsByExternalIds(items: $items) {
      ... on MediaItem {
        id
        type
        state
        isRequested
        primaryExternalId
      }
    }
  }
`;
