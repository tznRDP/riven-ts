import { gql } from "@apollo/client";

import type {
  AddMagnetReleaseMutation,
  AddMagnetReleaseMutationVariables,
} from "./add-magnet-release.mutation.typegen";
import type { TypedDocumentNode } from "@apollo/client";

export const ADD_MAGNET_RELEASE: TypedDocumentNode<
  AddMagnetReleaseMutation,
  AddMagnetReleaseMutationVariables
> = gql`
  mutation AddMagnetRelease($mediaItemId: ID!, $magnet: String!) {
    addMagnetRelease(mediaItemId: $mediaItemId, magnet: $magnet)
  }
`;
