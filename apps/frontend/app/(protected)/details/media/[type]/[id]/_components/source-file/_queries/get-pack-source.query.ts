import { gql } from "@apollo/client";

import type {
  GetPackSourceQuery,
  GetPackSourceQueryVariables,
} from "./get-pack-source.query.typegen.ts";
import type { TypedDocumentNode } from "@apollo/client";

/**
 * The release riven grabbed for a whole show or season (a pack), and the
 * files its episodes got. Riven only shows the release to admins.
 *
 * Episodes ask for their release just as an episode's own page does, so the
 * two can share the cache.
 */
export const GET_PACK_SOURCE: TypedDocumentNode<
  GetPackSourceQuery,
  GetPackSourceQueryVariables
> = gql`
  query GetPackSource($id: ID!) {
    mediaItemById(id: $id) {
      ... on Show {
        id
        activeStream {
          infoHash
          parsedData
        }
        # Specials can come in a pack of the whole show too
        seasons(includeSpecials: true) {
          id
          episodes {
            id
            activeStream {
              infoHash
              parsedData
            }
            mediaEntries {
              id
              fileSize(units: byte, precision: 0) {
                size
              }
              provider
            }
          }
        }
      }
      ... on Season {
        id
        activeStream {
          infoHash
          parsedData
        }
        episodes {
          id
          activeStream {
            infoHash
            parsedData
          }
          mediaEntries {
            id
            fileSize(units: byte, precision: 0) {
              size
            }
            provider
          }
        }
      }
    }
  }
`;
