"use client";

import { useMediaItemState } from "#components/providers/media-item-states/media-item-states-provider.tsx";

import { ItemStateMarker } from "./item-state-marker.tsx";

import type { MediaItemStateLookup } from "#components/providers/media-item-states/media-item-states-provider.tsx";

/**
 * The marker for an item in the library, in the state the
 * `MediaItemStatesProvider` above it looked up. Nothing for an item that isn't
 * in the library.
 */
export function LibraryStateMarker({ item }: { item: MediaItemStateLookup }) {
  const state = useMediaItemState(item);

  return state ? <ItemStateMarker state={state} /> : null;
}
