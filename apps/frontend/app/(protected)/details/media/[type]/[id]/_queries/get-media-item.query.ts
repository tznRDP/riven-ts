import { gql } from "@apollo/client";

import type {
  GetMediaItemQuery,
  GetMediaItemQueryVariables,
} from "./get-media-item.query.typegen.ts";
import type { TypedDocumentNode } from "@apollo/client";

export const GET_MEDIA_ITEM: TypedDocumentNode<
  GetMediaItemQuery,
  GetMediaItemQueryVariables
> = gql`
  query GetMediaItem($id: ID!, $type: TopLevelMediaItemType!) {
    tmdbItem(id: $id, type: $type) {
      id
      type
      backdropUrl
      logo(width: 750) {
        aspectRatio
        url
        height
        width
      }
      trailer {
        id
        name
        site
        key
        url
      }
      title
      originalTitle
      romanisedOriginalTitle
      posterUrl
      overview
      genres {
        id
        name
      }
      year
      runtime
      language
      certification
      status
      originCountry
      productionCompanies {
        id
        name
        logoPath
        originCountry
      }
      revenue
      budget
      imdbId
      isRequestable
      ratings {
        rottenTomatoes {
          logo
          score
          url
        }
        rottenTomatoesAudience {
          logo
          score
          url
        }
      }
      releaseDates {
        type
        date
      }
      collection {
        id
        name
        backdropUrl
      }
      # Shows only: how it's airing, where, and who made it
      showStatus
      firstAirDate
      lastAirDate
      nextEpisode {
        seasonNumber
        episodeNumber
        airDate
      }
      networks {
        id
        name
      }
      createdBy {
        id
        name
      }
      directors {
        id
        name
      }
      mediaItem {
        ... on MediaItem {
          id
          isRequested
          state
          # The file riven pulled, and the release it came from. Riven only
          # shows the release to admins; the page still loads without it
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
      # filesystemEntries {
      #   id
      #   fileSize {
      #     size
      #     units
      #   }
      #   createdAt
      #   type
      #   originalFilename
      #   plugin
      # }
      # mediaMetadata {
      #   subtitleTracks {
      #     language
      #   }
      #   qualitySource
      #   isRemux
      #   isProper
      #   isRepack
      #   bitRate
      #   duration
      #   containerFormat
      #   audioTracks {
      #     channels
      #     codec
      #   }
      #   fileName
      #   video {
      #     resolution {
      #       width
      #       height
      #       codec
      #       bitDepth
      #       hdrType
      #       frameRate
      #     }
      #   }
      # }
    }
  }
`;
