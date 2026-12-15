import { gql } from "@apollo/client";

import type {
  StartManualScrapeMutation,
  StartManualScrapeMutationVariables,
} from "./start-manual-scrape.mutation.typegen";
import type { TypedDocumentNode } from "@apollo/client";

export const START_MANUAL_SCRAPE: TypedDocumentNode<
  StartManualScrapeMutation,
  StartManualScrapeMutationVariables
> = gql`
  mutation StartManualScrape($input: StartManualScrapeInput!) {
    startManualScrape(input: $input)
  }
`;
