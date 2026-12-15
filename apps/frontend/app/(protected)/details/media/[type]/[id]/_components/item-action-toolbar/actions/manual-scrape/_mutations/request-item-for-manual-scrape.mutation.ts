import { gql } from "@apollo/client";

import type {
  RequestItemForManualScrapeMutation,
  RequestItemForManualScrapeMutationVariables,
} from "./request-item-for-manual-scrape.mutation.typegen";
import type { TypedDocumentNode } from "@apollo/client";

export const REQUEST_ITEM_FOR_MANUAL_SCRAPE: TypedDocumentNode<
  RequestItemForManualScrapeMutation,
  RequestItemForManualScrapeMutationVariables
> = gql`
  mutation RequestItemForManualScrape(
    $input: RequestItemInput!
    $seasonNumber: Int
    $episodeNumber: Int
  ) {
    requestItemForManualScrape(
      input: $input
      seasonNumber: $seasonNumber
      episodeNumber: $episodeNumber
    )
  }
`;
