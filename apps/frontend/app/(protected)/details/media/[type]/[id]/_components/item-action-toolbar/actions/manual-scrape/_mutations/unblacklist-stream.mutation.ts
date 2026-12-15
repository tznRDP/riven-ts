import { gql } from "@apollo/client";

import type {
  UnblacklistStreamMutation,
  UnblacklistStreamMutationVariables,
} from "./unblacklist-stream.mutation.typegen";
import type { TypedDocumentNode } from "@apollo/client";

export const UNBLACKLIST_STREAM: TypedDocumentNode<
  UnblacklistStreamMutation,
  UnblacklistStreamMutationVariables
> = gql`
  mutation UnblacklistStream($infoHash: ID!) {
    unblacklistStream(infoHash: $infoHash)
  }
`;
