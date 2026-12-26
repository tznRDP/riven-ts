import { gql } from "@apollo/client";

import { SEASON_IN_LIBRARY_FRAGMENT } from "../_queries/season-in-library.fragment.ts";

import type {
  OnSeasonInLibraryUpdatedSubscription,
  OnSeasonInLibraryUpdatedSubscriptionVariables,
} from "./on-season-in-library-updated.subscription.typegen.ts";
import type { TypedDocumentNode } from "@apollo/client";

/** Sends the open season again whenever its state, or one of its episodes', changes. */
export const ON_SEASON_IN_LIBRARY_UPDATED: TypedDocumentNode<
  OnSeasonInLibraryUpdatedSubscription,
  OnSeasonInLibraryUpdatedSubscriptionVariables
> = gql`
  subscription OnSeasonInLibraryUpdated($id: ID!) {
    seasonUpdated(id: $id) {
      ...SeasonInLibrary @unmask
    }
  }

  ${SEASON_IN_LIBRARY_FRAGMENT}
`;
