import { cn } from "cn";

import { formatFullTitle } from "./_utilities/format-full-title.ts";
import { ConfirmItemAction } from "./actions/_components/confirm-item-action.tsx";
import { ManualScrapeAction } from "./actions/manual-scrape/manual-scrape-action.tsx";
import { RequestMovieAction } from "./actions/request-item/request-movie-action.tsx";
import { RequestShowAction } from "./actions/request-item/request-show-action.tsx";
import { confirmItemActions } from "./confirm-item-actions.tsx";

import type { MediaItemType } from "#app/_types/__generated__/graphql.ts";
import type { MediaItemAction } from "@repo/util-plugin-sdk/dto/enums/media-item-action.enum";
import type { ComponentProps } from "react";

export interface ItemActionsProps extends Omit<ComponentProps<"div">, "title"> {
  title: string;
  /** The show's title, for a season or an episode, so Manual Scrape names the item in full. */
  showTitle?: string;
  mediaType: MediaItemType;
  /** For a season, or an episode of it. */
  seasonNumber?: number;
  episodeNumber?: number;
  /** The movie's TMDB ID, or the show's TVDB ID, for its seasons and episodes too. */
  externalIds: { tmdbId: string } | { tvdbId: string };
  /** The request for the movie or show, if there is one. */
  itemRequest: { id: string; seasons: number[] | null } | null | undefined;
  /** The item in the library, if it's there. */
  mediaItem:
    | { id: string; availableActions: MediaItemAction[] }
    | null
    | undefined;
  /** The show's seasons to request, for anything but a movie. */
  seasons: ComponentProps<typeof RequestShowAction>["seasons"];
}

/**
 * The buttons for what can be done with an item, each behind a dialog. An item
 * that isn't in the library can be requested, or scraped by hand.
 */
export function ItemActions({
  className,
  title,
  showTitle,
  mediaType,
  seasonNumber,
  episodeNumber,
  externalIds,
  itemRequest,
  mediaItem,
  seasons,
  ...props
}: ItemActionsProps) {
  const availableActions = new Set<MediaItemAction>(
    mediaItem?.availableActions ?? [
      mediaType === "movie" ? "request_single" : "request_multiple",
      // An item that isn't in the library is added, paused, for a manual scrape
      ...(itemRequest ? [] : (["manual_scrape"] as const)),
    ],
  );

  if (availableActions.size === 0) {
    return null;
  }

  const targetIds = { itemRequest: itemRequest?.id, mediaItem: mediaItem?.id };

  return (
    <div
      className={cn("flex flex-wrap items-center gap-2", className)}
      {...props}
    >
      {availableActions.has("request_single") && mediaType === "movie" && (
        <RequestMovieAction title={title} externalIds={externalIds} />
      )}
      {(availableActions.has("request_multiple") ||
        availableActions.has("request_more")) &&
        mediaType !== "movie" && (
          <RequestShowAction
            title={title}
            externalIds={externalIds}
            requestedSeasons={new Set(itemRequest?.seasons)}
            seasons={seasons}
          />
        )}
      {confirmItemActions.map(
        ({
          availableAction,
          target,
          action,
          pendingLabel,
          ...confirmProps
        }) => {
          const targetId = targetIds[target];

          if (!availableActions.has(availableAction) || !targetId) {
            return null;
          }

          return (
            <ConfirmItemAction
              key={availableAction}
              action={action.bind(null, targetId)}
              title={`${pendingLabel} "${title}"`}
              {...confirmProps}
            />
          );
        },
      )}
      {/* In one place whether or not the item is in the library, so the
      window stays open while the page catches up with an item it added */}
      {availableActions.has("manual_scrape") && (mediaItem ?? !itemRequest) && (
        <ManualScrapeAction
          mediaItemId={mediaItem?.id}
          addToLibrary={
            mediaItem
              ? undefined
              : {
                  type: mediaType === "movie" ? "movie" : "show",
                  ...externalIds,
                  ...(seasonNumber !== undefined && { seasonNumber }),
                  ...(episodeNumber !== undefined && { episodeNumber }),
                }
          }
          title={formatFullTitle({
            title,
            showTitle,
            seasonNumber,
            episodeNumber,
          })}
          mediaType={mediaType}
        />
      )}
    </div>
  );
}
