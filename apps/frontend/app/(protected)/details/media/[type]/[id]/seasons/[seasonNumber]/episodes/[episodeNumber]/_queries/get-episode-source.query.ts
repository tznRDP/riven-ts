import { gql } from "@apollo/client";

import type {
  GetEpisodeSourceQuery,
  GetEpisodeSourceQueryVariables,
} from "./get-episode-source.query.typegen.ts";
import type { TypedDocumentNode } from "@apollo/client";

/**
 * The file riven pulled for an episode, and the release it came from. Riven
 * only shows the release to admins.
 */
export const GET_EPISODE_SOURCE: TypedDocumentNode<
  GetEpisodeSourceQuery,
  GetEpisodeSourceQueryVariables
> = gql`
  query GetEpisodeSource($id: ID!) {
    mediaItemById(id: $id) {
      ... on MediaItem {
        id
        activeStream {
          infoHash
          parsedData
        }
        mediaEntries {
          id
          originalFilename
          fileSize(units: gigabyte, precision: 1) {
            size
            units
          }
          provider
        }
      }
    }
  }
`;
