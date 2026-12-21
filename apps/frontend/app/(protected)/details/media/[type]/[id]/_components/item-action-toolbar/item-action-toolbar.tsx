import { cn } from "cn";
import { io } from "next/cache";

import { fly } from "#components/_animations/fly.ts";
import { query } from "#lib/graphql/client.ts";

import { fetchItemSeasons } from "../item-seasons/_data-access/fetch-item-seasons.ts";
import { RefreshOnItemRequestChange } from "./_components/refresh-on-item-request-change.tsx";
import { GET_MEDIA_ITEM_ACTIONS } from "./_queries/get-media-item-actions.query.ts";
import { formatFullTitle } from "./_utilities/format-full-title.ts";
import { ConfirmItemAction } from "./actions/_components/confirm-item-action.tsx";
import { ManualScrapeAction } from "./actions/manual-scrape/manual-scrape-action.tsx";
import { RequestMovieAction } from "./actions/request-item/request-movie-action.tsx";
import { RequestShowAction } from "./actions/request-item/request-show-action.tsx";
import { confirmItemActions } from "./confirm-item-actions.tsx";

import type { MediaItemType } from "#app/_types/__generated__/graphql.ts";
import type { MediaItemAction } from "@repo/util-plugin-sdk/dto/enums/media-item-action.enum";

type ItemActionToolbarProps = {
  title: string;
  /** The show's title, for a season or an episode, so Manual Scrape names the item in full */
  showTitle?: string;
  externalId: string;
  mediaType: MediaItemType;
  episodeNumber?: number;
  seasonNumber?: number;
} & (
  | {
      mediaType: "season";
      seasonNumber: number;
    }
  | {
      mediaType: "episode";
      seasonNumber: number;
      episodeNumber: number;
    }
  | {
      mediaType: "movie" | "show";
      episodeNumber?: never;
      seasonNumber?: never;
    }
);

export async function ItemActionToolbar({
  externalId,
  mediaType,
  episodeNumber,
  seasonNumber,
  title,
  showTitle,
}: ItemActionToolbarProps) {
  await io();

  const fullTitle = formatFullTitle({
    title,
    showTitle,
    seasonNumber,
    episodeNumber,
  });

  const externalIds =
    mediaType === "movie" ? { tmdbId: externalId } : { tvdbId: externalId };

  const { data } = await query({
    query: GET_MEDIA_ITEM_ACTIONS,
    variables: {
      type: mediaType,
      ...(episodeNumber === undefined ? {} : { episodeNumber }),
      ...(seasonNumber === undefined ? {} : { seasonNumber }),
      ...externalIds,
    },
  });

  const isInLibrary = Boolean(data?.itemRequestByExternalIds);
  const availableActions = new Set<MediaItemAction>(
    data?.itemRequestByExternalIds?.mediaItem?.availableActions ?? [
      mediaType === "movie" ? "request_single" : "request_multiple",
      // An item that isn't in the library is added, paused, for a manual scrape
      ...(isInLibrary ? [] : (["manual_scrape"] as const)),
    ],
  );

  const targetIds = {
    itemRequest: data?.itemRequestByExternalIds?.id,
    mediaItem: data?.itemRequestByExternalIds?.mediaItem?.id,
  };

  return (
    <>
      <RefreshOnItemRequestChange externalIds={externalIds} />
      {availableActions.size > 0 && (
        <div
          className={cn(
            "flex flex-wrap items-center gap-2 delay-150 animation-duration-400",
            fly,
          )}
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
                requestedSeasons={
                  new Set(data?.itemRequestByExternalIds?.seasons)
                }
                seasons={await fetchItemSeasons(externalId)}
              />
            )}
          {confirmItemActions.map(
            ({ availableAction, target, action, pendingLabel, ...props }) => {
              const targetId = targetIds[target];

              if (!availableActions.has(availableAction) || !targetId) {
                return null;
              }

              return (
                <ConfirmItemAction
                  key={availableAction}
                  action={action.bind(null, targetId)}
                  title={`${pendingLabel} "${title}"`}
                  {...props}
                />
              );
            },
          )}
          {/* In one place whether or not the item is in the library, so the
          window stays open while the page catches up with an item it added */}
          {availableActions.has("manual_scrape") &&
            (targetIds.mediaItem ?? !isInLibrary) && (
              <ManualScrapeAction
                mediaItemId={targetIds.mediaItem}
                addToLibrary={
                  targetIds.mediaItem
                    ? undefined
                    : {
                        type: mediaType === "movie" ? "movie" : "show",
                        ...externalIds,
                        ...(seasonNumber !== undefined && { seasonNumber }),
                        ...(episodeNumber !== undefined && { episodeNumber }),
                      }
                }
                title={fullTitle}
                mediaType={mediaType}
              />
            )}
        </div>
      )}
    </>
  );
}
