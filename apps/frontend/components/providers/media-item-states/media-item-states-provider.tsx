"use client";

import { useQuery } from "@apollo/client/react";
import { createContext, use, useMemo } from "react";

import { GET_MEDIA_ITEM_STATES } from "./_queries/get-media-item-states.query.ts";

import type { MediaItemState } from "@repo/util-plugin-sdk/dto/enums/media-item-state.enum";
import type { TopLevelMediaItemType } from "@repo/util-plugin-sdk/dto/enums/top-level-media-item-type.enum";
import type { PropsWithChildren } from "react";

/**
 * A movie or show by the external ID Riven requests it with (the TMDB ID for
 * movies, the TVDB ID for shows), and its state when that's already known.
 */
export interface MediaItemStateLookup {
  id: string;
  type: TopLevelMediaItemType;
  isRequestable?: boolean;
  state?: MediaItemState | null;
}

/** Anything with a poster: people and studios are never in the library. */
type PosterItem = Omit<MediaItemStateLookup, "type"> & { type: string };

const keyOf = ({ id, type }: { id: string; type: string }) => `${type}:${id}`;

interface MediaItemStates {
  states: ReadonlyMap<string, MediaItemState>;
  /** Until the first answer, whether an item is in the library isn't known. */
  isLoading: boolean;
}

const MediaItemStatesContext = createContext<MediaItemStates | null>(null);

interface MediaItemStatesProviderProps extends PropsWithChildren {
  items: MediaItemStateLookup[];
}

/**
 * Looks up in one request which of `items` are in the library and in what
 * state, for the posters inside to show it. Items that already carry their
 * state, or can't be requested, aren't looked up.
 */
export function MediaItemStatesProvider({
  items,
  children,
}: MediaItemStatesProviderProps) {
  const lookups = useMemo(
    () =>
      items
        .filter(
          (item) => item.state === undefined && item.isRequestable !== false,
        )
        .map(({ id, type }) => ({ id, type })),
    [items],
  );

  const { data, loading } = useQuery(GET_MEDIA_ITEM_STATES, {
    variables: { items: lookups },
    skip: lookups.length === 0,
  });

  const isLoading = loading && !data;
  const value = useMemo(
    () => ({
      states: new Map(
        (data?.mediaItemsByExternalIds ?? [])
          .filter((item) => item.isRequested)
          .map(
            (item) =>
              [
                keyOf({ id: item.primaryExternalId, type: item.type }),
                item.state,
              ] as const,
          ),
      ),
      isLoading,
    }),
    [data, isLoading],
  );

  return (
    <MediaItemStatesContext value={value}>{children}</MediaItemStatesContext>
  );
}

/**
 * Reads the states of several items at once: `getState` answers as
 * `useMediaItemState` does. While `isLoading`, no item has one yet.
 */
export function useMediaItemStates() {
  const context = use(MediaItemStatesContext);

  return {
    isLoading: context?.isLoading ?? false,
    getState: (item: PosterItem) =>
      item.state ?? context?.states.get(keyOf(item)),
  };
}

/**
 * The state of a requested item: the one it carries, or else the one a
 * `MediaItemStatesProvider` above it looked up. Undefined when the item isn't
 * in the library.
 */
export function useMediaItemState(item: PosterItem) {
  const { getState } = useMediaItemStates();

  return getState(item);
}
