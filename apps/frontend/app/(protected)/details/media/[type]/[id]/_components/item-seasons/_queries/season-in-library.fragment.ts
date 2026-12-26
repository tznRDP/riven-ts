import { gql } from "@apollo/client";

/**
 * A season in the library and its episodes, with what can be done with them
 * and the files riven pulled for them. Riven only shows the releases the files
 * came from (their active streams) to admins.
 */
export const SEASON_IN_LIBRARY_FRAGMENT = gql`
  fragment SeasonInLibrary on Season {
    id
    number
    isRequested
    state
    availableActions
    activeStream {
      infoHash
      parsedData
    }
    episodes {
      id
      number
      isRequested
      state
      availableActions
      activeStream {
        infoHash
        parsedData
      }
      mediaEntries {
        id
        originalFilename
        provider
        fileSize(units: byte, precision: 0) {
          size
        }
      }
    }
  }
`;
