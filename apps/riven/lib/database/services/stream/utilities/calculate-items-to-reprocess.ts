import {
  Episode,
  Movie,
  Season,
  Show,
  ShowLikeMediaItem,
} from "@repo/util-plugin-sdk/dto/entities";

import type { MediaItem } from "@repo/util-plugin-sdk/dto/entities";

async function getItemToReprocess(
  item: MediaItem,
  mediaItems: Set<MediaItem>,
): Promise<MediaItem | undefined> {
  if (item instanceof Movie) {
    return item;
  }

  if (item instanceof ShowLikeMediaItem) {
    const show = await item.getShow();

    if (mediaItems.has(show)) {
      return show;
    }
  }

  if (item instanceof Season) {
    const episodes = await item.episodes.loadItems();

    if (episodes.every((episode) => mediaItems.has(episode))) {
      return item;
    }
  }

  if (item instanceof Episode) {
    const season = await item.season.loadOrFail();

    return mediaItems.has(season) ? season : item;
  }

  return undefined;
}

/**
 * Riven leaves a paused season or show alone, so the episodes in it that lost
 * their files are processed by themselves instead.
 */
function leaveOutPausedParents(mediaItems: Set<MediaItem>) {
  const items = [...mediaItems];

  if (!items.some((item) => item.state === "paused")) {
    return mediaItems;
  }

  return new Set(
    items.filter((item) => item.state !== "paused" && !(item instanceof Show)),
  );
}

export async function calculateItemsToReprocess(mediaItems: Set<MediaItem>) {
  if (mediaItems.size === 0) {
    throw new Error(
      "Cannot determine items to reprocess: no media items provided",
    );
  }

  const itemsToReprocess = new Set<MediaItem>();
  const processableItems = leaveOutPausedParents(mediaItems);

  for (const item of processableItems) {
    const itemToReprocess = await getItemToReprocess(item, processableItems);

    if (itemToReprocess) {
      itemsToReprocess.add(itemToReprocess);
    }
  }

  return itemsToReprocess;
}
