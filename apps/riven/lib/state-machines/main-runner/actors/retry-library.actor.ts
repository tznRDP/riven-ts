import { Episode, Movie, Season } from "@repo/util-plugin-sdk/dto/entities";

import { fromPromise } from "xstate";

import { services } from "#database/database.ts";
import { enqueueProcessItemRequest } from "#message-queue/flows/process-item-request/enqueue-process-item-request.ts";
import { enqueueProcessMediaItem } from "#message-queue/flows/process-media-item/enqueue-process-media-item.ts";
import { logger } from "#utilities/logger/logger.ts";

import type { ProcessMediaItemFlow } from "#message-queue/flows/process-media-item/process-media-item.schema.ts";
import type {
  ItemRequest,
  MediaItem,
} from "@repo/util-plugin-sdk/dto/entities";

/** The step to go on from, or `null` for an item that has nothing to retry, like one that failed or is paused */
function getMediaItemStep(
  item: MediaItem,
): ProcessMediaItemFlow["input"]["step"] | null {
  switch (item.state) {
    case "partially_completed":
    case "indexed": {
      return "scrape";
    }
    case "scraped": {
      return "download";
    }
    case "downloaded":
    case "failed":
    case "completed":
    case "paused":
    case "unreleased": {
      return null;
    }
  }
}

async function getItemsToRetry(item: MediaItem): Promise<MediaItem[]> {
  if (item instanceof Movie || item instanceof Episode) {
    return [item];
  }

  const itemsToRetry: MediaItem[] = [];

  for (const incompleteItem of await item.getIncompleteItems()) {
    if (incompleteItem instanceof Season && incompleteItem.state === "failed") {
      // The season is out of tries, but its episodes have their own
      itemsToRetry.push(...(await incompleteItem.getIncompleteEpisodes()));
    } else {
      itemsToRetry.push(incompleteItem);
    }
  }

  return itemsToRetry;
}

async function retryRequest(request: ItemRequest) {
  try {
    await enqueueProcessItemRequest({ item: request });
  } catch (error) {
    logger.error(
      `Error retrying the request for ${request.externalIdsLabel.join(" | ")}`,
      { err: error },
    );
  }
}

async function retryMediaItem(item: MediaItem) {
  try {
    for (const itemToRetry of await getItemsToRetry(item)) {
      const step = getMediaItemStep(itemToRetry);

      if (step) {
        await enqueueProcessMediaItem({
          id: itemToRetry.id,
          step,
          fanOut: false,
        });
      }
    }
  } catch (error) {
    logger.error(`Error retrying ${item.fullTitle}`, { err: error });
  }
}

export const retryLibrary = fromPromise(async () => {
  try {
    logger.verbose("Retrying library items");

    const pendingRequests =
      await services.retryLibraryService.getItemRequestsToRetry();

    const pendingItems =
      await services.retryLibraryService.getMediaItemsToRetry();

    if (pendingItems.length === 0 && pendingRequests.length === 0) {
      logger.verbose("No pending library items to retry");

      return;
    }

    if (pendingRequests.length > 0) {
      logger.verbose(
        `Found ${pendingRequests.length.toString()} pending item request(s) to retry`,
      );
    }

    if (pendingItems.length > 0) {
      logger.verbose(
        `Found ${pendingItems.length.toString()} pending library item(s) to retry`,
      );
    }

    // An error stays with its own item, so the rest of the library still gets its turn
    for (const request of pendingRequests) {
      await retryRequest(request);
    }

    for (const item of pendingItems) {
      await retryMediaItem(item);
    }
  } catch (error) {
    logger.error("Error retrying library", { err: error });
  }
});
