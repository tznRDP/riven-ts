import { gql } from "@apollo/client";

import type {
  GetManualScrapeReleasesQuery,
  GetManualScrapeReleasesQueryVariables,
} from "./get-manual-scrape-releases.query.typegen";
import type { TypedDocumentNode } from "@apollo/client";

export const GET_MANUAL_SCRAPE_RELEASES: TypedDocumentNode<
  GetManualScrapeReleasesQuery,
  GetManualScrapeReleasesQueryVariables
> = gql`
  query GetManualScrapeReleases($mediaItemId: ID!) {
    manualScrapeReleases(mediaItemId: $mediaItemId) {
      stream {
        infoHash
        parsedData
      }
      isCurrent
      isBlacklisted
      isCached
      size
      rank
      filteredReason
    }
  }
`;
