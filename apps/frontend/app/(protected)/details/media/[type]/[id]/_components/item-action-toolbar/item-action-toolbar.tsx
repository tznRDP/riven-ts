import { cn } from "cn";
import { io } from "next/cache";

import { fly } from "#components/_animations/fly.ts";
import { query } from "#lib/graphql/client.ts";

import { fetchItemSeasons } from "../item-seasons/_data-access/fetch-item-seasons.ts";
import { RefreshOnItemRequestChange } from "./_components/refresh-on-item-request-change.tsx";
import { GET_MEDIA_ITEM_ACTIONS } from "./_queries/get-media-item-actions.query.ts";
import { ItemActions } from "./item-actions.tsx";

import type { TopLevelMediaItemType } from "#app/_types/__generated__/graphql.ts";

interface ItemActionToolbarProps {
  title: string;
  externalId: string;
  mediaType: TopLevelMediaItemType;
}

/**
 * Looks up what can be done with a movie or show, and shows the buttons for it.
 */
export async function ItemActionToolbar({
  externalId,
  mediaType,
  title,
}: ItemActionToolbarProps) {
  await io();

  const externalIds =
    mediaType === "movie" ? { tmdbId: externalId } : { tvdbId: externalId };

  const [{ data }, seasons] = await Promise.all([
    query({
      query: GET_MEDIA_ITEM_ACTIONS,
      variables: { type: mediaType, ...externalIds },
    }),
    // Only requesting a show needs its seasons, so the rest works without them
    mediaType === "movie"
      ? null
      : fetchItemSeasons(externalId).catch(() => null),
  ]);

  return (
    <>
      <RefreshOnItemRequestChange externalIds={externalIds} />
      <ItemActions
        className={cn("delay-150 animation-duration-400", fly)}
        title={title}
        mediaType={mediaType}
        externalIds={externalIds}
        itemRequest={data?.itemRequestByExternalIds}
        mediaItem={data?.itemRequestByExternalIds?.mediaItem}
        seasons={seasons}
      />
    </>
  );
}
