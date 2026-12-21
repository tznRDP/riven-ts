import { gql } from "@apollo/client";

import type {
  RescrapeReleasesMutation,
  RescrapeReleasesMutationVariables,
} from "./rescrape-releases.mutation.typegen";
import type { TypedDocumentNode } from "@apollo/client";

export const RESCRAPE_RELEASES: TypedDocumentNode<
  RescrapeReleasesMutation,
  RescrapeReleasesMutationVariables
> = gql`
  mutation RescrapeReleases($mediaItemId: ID!) {
    rescrapeReleases(mediaItemId: $mediaItemId) {
      foundCount
      fittingCount
      newCount
    }
  }
`;
