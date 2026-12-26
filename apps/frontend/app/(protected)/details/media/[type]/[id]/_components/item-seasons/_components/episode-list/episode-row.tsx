"use client";

import { useApolloClient } from "@apollo/client/react";
import { cn } from "cn";
import { ChevronDown, Mountain } from "lucide-react";
import Image from "next/image";
import { useState } from "react";

import { StatusBadge } from "#components/media/status-badge/status-badge.tsx";

import { ItemActions } from "../../../item-action-toolbar/item-actions.tsx";
import { useRestingPointer } from "../../_hooks/use-resting-pointer.ts";
import { formatEpisodeDetails } from "../../_utilities/format-episode-details.ts";
import { toShowAddress } from "../../_utilities/show-address.ts";
import { EpisodeFileLine, EpisodeSourceFile } from "./episode-source.tsx";
import { EpisodeTitle } from "./episode-title.tsx";
import { folded } from "./folded.ts";
import { createGuestStarsQuery } from "./guest-stars-query.ts";
import { GuestStars } from "./guest-stars.tsx";

import type { ItemActionsProps } from "../../../item-action-toolbar/item-actions.tsx";
import type { GetSeasonQuery } from "../../_queries/get-season.query.typegen.ts";
import type { EpisodeInLibrary } from "./episode-source.tsx";
import type { HTMLAttributes } from "react";

export type IndexedEpisode = NonNullable<
  GetSeasonQuery["tmdbItem"]["season"]
>["episodes"][number];

export interface EpisodeRowProps
  extends
    Pick<HTMLAttributes<HTMLLIElement>, "className" | "style">,
    Pick<ItemActionsProps, "itemRequest" | "seasons"> {
  showId: string;
  showTitle: string;
  seasonNumber: number;
  episode: IndexedEpisode;
  /** The episode in the library, if it's there. */
  mediaItem: EpisodeInLibrary | undefined;
  /** The locale to write the episode's date in. */
  locale: string;
  isOpen: boolean;
  onToggle: () => void;
}

/** What an open episode's guest stars and source file come after: the last of the text that shows while it's closed. */
function getLastText({ overview }: IndexedEpisode, details: string) {
  if (overview) {
    return "overview";
  }

  return details ? "details" : "title";
}

/** An episode's still, which grows in its slot rather than taking its new size at once. */
function EpisodeStill({
  url,
  isOpen,
}: {
  url: string | null;
  isOpen: boolean;
}) {
  return (
    <span
      data-part="picture"
      className="
        absolute inset-0 flex items-center justify-center overflow-hidden
        rounded-xl bg-muted text-muted-foreground
      "
    >
      {url ? (
        <Image
          alt=""
          src={url}
          loading="lazy"
          className="object-cover"
          fill
          // As large as it gets, so opening the episode doesn't load it again
          sizes="(max-width: 1024px) 100vw, 384px"
        />
      ) : (
        <Mountain size={isOpen ? 32 : 24} strokeWidth={1} />
      )}
    </span>
  );
}

/**
 * One of a season's episodes, on a row that opens in place: its still and text
 * grow, and what can be done with it, its guest stars and its source file
 * unfold from them.
 *
 * What travels as it opens is named with `data-part`, and what only shows in
 * an open episode says which part it comes after, for `moveEpisodes`.
 */
export function EpisodeRow({
  className,
  style,
  showId,
  showTitle,
  seasonNumber,
  episode,
  mediaItem,
  itemRequest,
  seasons,
  locale,
  isOpen,
  onToggle,
}: EpisodeRowProps) {
  const client = useApolloClient();
  const lookup = {
    id: showId,
    seasonNumber,
    episodeNumber: episode.number,
  };
  const restingPointer = useRestingPointer(() => {
    void client.query(createGuestStarsQuery(lookup));
  });

  // The rest of an episode is only there once it's been opened. It stays when
  // the episode closes, to fold up
  const [hasOpened, setHasOpened] = useState(isOpen);

  if (isOpen && !hasOpened) {
    setHasOpened(true);
  }

  const details = formatEpisodeDetails({ ...episode, locale }).join(" • ");
  const lastText = getLastText(episode, details);
  const [file] = mediaItem?.mediaEntries ?? [];

  return (
    <li
      data-episode={episode.number}
      style={style}
      className={cn(
        `
          relative grid items-start gap-x-4 rounded-2xl p-2
          @3xl/details:gap-x-6
          details-wide:[--is-wide:1]
        `,
        isOpen
          ? `
            z-10 my-3
            [grid-template:'picture_picture'_auto_'text_chevron'_auto_'source_source'_auto/minmax(0,1fr)_auto]
            first:mt-0
            last:mb-0
            @3xl/details:[grid-template:'picture_text_chevron'_auto_'picture_source_chevron'_1fr/24rem_minmax(0,1fr)_auto]
            details-wide:[grid-template:'picture_text_source_chevron'_auto/24rem_minmax(0,1fr)_40rem_auto]
          `
          : `
            transition-colors duration-200
            [grid-template:'picture_text_chevron'_auto/8rem_minmax(0,1fr)_auto]
            hover:bg-muted/40
            @xl/details:[grid-template:'picture_text_chevron'_auto/11rem_minmax(0,1fr)_auto]
            @3xl/details:[grid-template:'picture_text_file_chevron'_auto/11rem_minmax(0,1fr)_auto_auto]
          `,
        className,
      )}
      {...restingPointer}
    >
      {/* The title is what opens the episode for a keyboard or a screen reader. The still and the arrow do for the pointer */}
      <button
        aria-hidden
        tabIndex={-1}
        type="button"
        className="
          relative block aspect-video w-full cursor-pointer [grid-area:picture]
        "
        onClick={onToggle}
      >
        <EpisodeStill url={episode.posterUrl} isOpen={isOpen} />
      </button>
      <div
        className={cn(
          "flex min-w-0 flex-col items-start [grid-area:text]",
          isOpen
            ? `
              gap-4 pt-4
              @3xl/details:pt-0
            `
            : "gap-1.5 py-1",
        )}
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <EpisodeTitle
            number={episode.number}
            title={episode.title}
            href={toShowAddress(showId, {
              season: seasonNumber,
              episode: isOpen ? null : episode.number,
            })}
            isOpen={isOpen}
            onToggle={onToggle}
          />
          <span
            data-part="badge"
            className={cn("inline-flex", isOpen ? "text-sm" : "text-xs")}
          >
            <StatusBadge
              className={cn("transition-none", isOpen && "h-7 px-2.5 text-sm")}
              {...(mediaItem
                ? { isRequested: mediaItem.isRequested, state: mediaItem.state }
                : { isRequested: false })}
            />
          </span>
        </div>
        {hasOpened && (
          <ItemActions
            data-part="actions"
            data-after="title"
            className={cn(!isOpen && [folded, "opacity-0"])}
            title={episode.title}
            showTitle={showTitle}
            mediaType="episode"
            seasonNumber={seasonNumber}
            episodeNumber={episode.number}
            externalIds={{ tvdbId: showId }}
            itemRequest={itemRequest}
            mediaItem={mediaItem}
            seasons={seasons}
          />
        )}
        {details && (
          <p
            data-part="details"
            className={cn(
              "text-muted-foreground",
              isOpen ? "text-sm" : "text-xs",
            )}
          >
            {details}
          </p>
        )}
        {episode.overview && (
          <p
            data-part="overview"
            className={cn(
              "text-muted-foreground",
              // As wide for its letters either way, so its lines break at the same words
              isOpen
                ? "max-w-4xl text-base/relaxed"
                : "line-clamp-2 max-w-196 text-sm/relaxed",
            )}
          >
            {episode.overview}
          </p>
        )}
        {hasOpened && (
          <GuestStars episode={lookup} isOpen={isOpen} after={lastText} />
        )}
      </div>
      {file && (
        <EpisodeFileLine
          file={file}
          release={mediaItem?.activeStream ?? null}
          isOpen={isOpen}
        />
      )}
      {file && hasOpened && (
        <EpisodeSourceFile file={file} isOpen={isOpen} after={lastText} />
      )}
      <button
        aria-hidden
        tabIndex={-1}
        type="button"
        data-part="chevron"
        className={cn(
          `
            relative cursor-pointer rounded-lg p-2 text-muted-foreground
            [grid-area:chevron]
            hover:bg-muted hover:text-foreground
          `,
          isOpen
            ? `
              mt-3 self-start
              @3xl/details:mt-0
            `
            : "self-center",
        )}
        onClick={onToggle}
      >
        <ChevronDown
          className={cn(
            `
              block size-4 transition-[rotate] duration-500
              ease-[cubic-bezier(0.22,1,0.36,1)]
            `,
            isOpen && "rotate-180",
          )}
        />
      </button>
    </li>
  );
}
