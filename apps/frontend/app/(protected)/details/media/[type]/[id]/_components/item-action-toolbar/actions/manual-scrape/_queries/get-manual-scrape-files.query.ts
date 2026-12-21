import { gql } from "@apollo/client";

import type {
  GetManualScrapeFilesQuery,
  GetManualScrapeFilesQueryVariables,
} from "./get-manual-scrape-files.query.typegen";
import type { TypedDocumentNode } from "@apollo/client";

export const GET_MANUAL_SCRAPE_FILES: TypedDocumentNode<
  GetManualScrapeFilesQuery,
  GetManualScrapeFilesQueryVariables
> = gql`
  query GetManualScrapeFiles($mediaItemId: ID!, $infoHash: ID!) {
    manualScrapeFiles(mediaItemId: $mediaItemId, infoHash: $infoHash) {
      isCached
      files {
        path
        name
        size
        seasonNumber
        episodeNumbers
      }
      episodes {
        seasonNumber
        number
        title
      }
    }
  }
`;
