"use client";

import { cn } from "cn";
import { useRef } from "react";

import { fade } from "#components/_animations/fade.ts";

import { EpisodeRow } from "./episode-row.tsx";
import { useEpisodeMotion } from "./use-episode-motion.ts";

import type { EpisodeRowProps, IndexedEpisode } from "./episode-row.tsx";
import type { EpisodeInLibrary } from "./episode-source.tsx";

interface EpisodeListProps extends Pick<
  EpisodeRowProps,
  | "className"
  | "itemRequest"
  | "locale"
  | "seasonNumber"
  | "seasons"
  | "showId"
  | "showTitle"
> {
  episodes: IndexedEpisode[];
  /** The season's episodes that are in the library. */
  mediaItems: EpisodeInLibrary[];
  /** The number of the episode that's open, if one is. */
  openEpisode: number | null;
  /** Called with the number of the episode to open, or `null` to close the open one. */
  onOpenChange: (episode: number | null) => void;
}

/**
 * A season's episodes, each on a row that opens in place for the rest of it.
 */
export function EpisodeList({
  className,
  episodes,
  mediaItems,
  openEpisode,
  onOpenChange,
  ...rowProps
}: EpisodeListProps) {
  const list = useRef<HTMLOListElement>(null);
  const move = useEpisodeMotion(list, openEpisode);
  const mediaItemsByNumber = new Map(
    mediaItems.map((mediaItem) => [mediaItem.number, mediaItem]),
  );

  if (episodes.length === 0) {
    return (
      <p className={cn("text-muted-foreground", className)}>
        No episodes found.
      </p>
    );
  }

  return (
    <ol ref={list} className={cn("-mx-2 flex flex-col gap-1", className)}>
      {episodes.map((episode, index) => {
        const isOpen = episode.number === openEpisode;

        return (
          <EpisodeRow
            key={episode.id}
            {...rowProps}
            className={fade}
            // One after another, for as many as there's likely to be on the screen
            style={{
              animationDelay: `${(Math.min(index, 8) * 25).toString()}ms`,
            }}
            episode={episode}
            mediaItem={mediaItemsByNumber.get(episode.number)}
            isOpen={isOpen}
            onToggle={() => {
              move(() => {
                onOpenChange(isOpen ? null : episode.number);
              });
            }}
          />
        );
      })}
    </ol>
  );
}
