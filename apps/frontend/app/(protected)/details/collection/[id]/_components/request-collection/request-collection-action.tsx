"use client";

import { useAction } from "next-safe-action/hooks";
import { useState } from "react";
import { toast } from "sonner";

import { BaseItemAction } from "#app/(protected)/details/media/[type]/[id]/_components/item-action-toolbar/actions/_components/base-item-action.tsx";
import { TriggerButton } from "#app/(protected)/details/media/[type]/[id]/_components/item-action-toolbar/actions/request-item/_components/trigger-button.tsx";
import { useMediaItemStates } from "#components/providers/media-item-states/media-item-states-provider.tsx";

import { requestMovies } from "./_actions/request-movies.action.ts";
import { MovieSelector } from "./movie-selector.tsx";
import { RefetchStatesOnRequest } from "./refetch-states-on-request.tsx";

import type { IndexerData } from "#app/_types/__generated__/graphql.ts";

export type CollectionMovie = Pick<
  IndexerData,
  "id" | "title" | "type" | "year"
>;

interface RequestCollectionActionProps {
  /** The collection's name. */
  name: string;
  movies: CollectionMovie[];
}

/**
 * Requests the movies of a collection that aren't in the library yet, all at
 * once. Its window lists them, to leave some out. Shows nothing when the
 * library has them all.
 *
 * Needs a `MediaItemStatesProvider` with the movies above it.
 */
export function RequestCollectionAction({
  name,
  movies,
}: RequestCollectionActionProps) {
  const { getState, isLoading } = useMediaItemStates();
  const [isOpen, setIsOpen] = useState(false);
  const [watchedIds, setWatchedIds] = useState<string[]>([]);
  // Those requested just now, which take Riven a moment to add
  const [justRequestedIds, setJustRequestedIds] = useState<string[]>([]);
  const [skippedIds, setSkippedIds] = useState<ReadonlySet<string>>(new Set());

  const requestedIds = new Set([
    ...justRequestedIds,
    ...movies.filter((movie) => getState(movie)).map(({ id }) => id),
  ]);
  const missingIds = movies
    .map(({ id }) => id)
    .filter((id) => !requestedIds.has(id));
  const selectedIds = new Set(missingIds.filter((id) => !skippedIds.has(id)));

  const { execute, isExecuting } = useAction(requestMovies, {
    onSuccess({ input: { movieIds } }) {
      toast.success(
        movieIds.length === 1
          ? "Requested 1 movie"
          : `Requested ${movieIds.length.toString()} movies`,
      );
      setJustRequestedIds((ids) => [...ids, ...movieIds]);
      setIsOpen(false);
    },
    onError() {
      toast.error("Request failed!");
    },
  });

  return (
    <>
      {watchedIds.map((id) => (
        <RefetchStatesOnRequest key={id} tmdbId={id} />
      ))}
      {missingIds.length > 0 && (
        <BaseItemAction
          open={isOpen}
          onOpenChange={(open) => {
            setIsOpen(open);

            if (open) {
              // From before the request, so none of its changes are missed
              setWatchedIds((ids) => [...new Set([...ids, ...missingIds])]);
              setSkippedIds(new Set());
            }
          }}
          isExecuting={isExecuting}
          canSubmit={selectedIds.size > 0}
          onSubmit={(event) => {
            event.preventDefault();
            execute({ movieIds: [...selectedIds] });
          }}
          title={`Requesting "${name}"`}
          description="This will send a request to Riven to add these movies."
          slots={{
            triggerButton: (
              <TriggerButton label="Request Collection" disabled={isLoading} />
            ),
            content: (
              <MovieSelector
                movies={movies}
                requestedIds={requestedIds}
                selectedIds={selectedIds}
                onSelectedIdsChange={(newSelectedIds) => {
                  setSkippedIds(
                    new Set(missingIds.filter((id) => !newSelectedIds.has(id))),
                  );
                }}
              />
            ),
            submitButtonLabel: "Request Selected",
          }}
        />
      )}
    </>
  );
}
