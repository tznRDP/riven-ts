"use client";

import { useApolloClient, useSubscription } from "@apollo/client/react";

import { ON_ITEM_REQUEST_CHANGED } from "#app/(protected)/details/media/[type]/[id]/_components/item-action-toolbar/_subscriptions/on-item-request-changed.subscription.ts";
import { GET_MEDIA_ITEM_STATES } from "#components/providers/media-item-states/_queries/get-media-item-states.query.ts";

interface RefetchStatesOnRequestProps {
  tmdbId: string;
}

/**
 * Looks up the states of the page's posters again whenever the movie's request
 * changes. Riven handles requests in the background, so a movie is only in the
 * library a moment after it's requested.
 */
export function RefetchStatesOnRequest({
  tmdbId,
}: RefetchStatesOnRequestProps) {
  const client = useApolloClient();

  useSubscription(ON_ITEM_REQUEST_CHANGED, {
    variables: { tmdbId },
    ignoreResults: true,
    onData() {
      void client.refetchQueries({ include: [GET_MEDIA_ITEM_STATES] });
    },
  });

  // A component instead of a hook, so there can be one for each movie
  return null;
}
