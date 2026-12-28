import { ShowLikeMediaItem } from "@repo/util-plugin-sdk/dto/entities";

import chalk from "chalk";
import assert from "node:assert";

import { publishItemRequestChange } from "#graphql/pubsub.ts";

import type { MediaItemActionTools } from "./media-item-action-tools.ts";
import type { MediaItem } from "@repo/util-plugin-sdk/dto/entities";
import type { UUID } from "node:crypto";

/** Whether an item is a show, or in one, that's still airing and isn't paused. */
async function isInAiringShow(item: MediaItem) {
  if (!(item instanceof ShowLikeMediaItem)) {
    return false;
  }

  const show = await item.getShow();

  return show.status === "continuing" && show.state !== "paused";
}

/**
 * Hands a paused item back to Riven, with its paused seasons and episodes, and
 * has it get what's missing right away.
 *
 * @throws If the item isn't paused
 * @returns The item
 */
export async function resumeItem(
  id: UUID,
  { logger, mediaItemService }: MediaItemActionTools,
) {
  const { fullTitle, state } = await mediaItemService.getMediaItemById(id);

  assert.ok(state === "paused", `${fullTitle} isn't paused`);

  const item = await mediaItemService.resumeMediaItem(id);
  const itemRequest = await item.itemRequest.loadOrFail();
  const itemsToProcess = await mediaItemService.getItemsToRetry(id);

  // Loaded here, as the queue connects to Redis when it's loaded
  const [
    { clearProcessingJobs },
    { enqueueProcessItemRequest },
    { enqueueProcessMediaItem },
  ] = await Promise.all([
    import("#message-queue/flows/process-item-request/utilities/clear-processing-jobs.ts"),
    import("#message-queue/flows/process-item-request/enqueue-process-item-request.ts"),
    import("#message-queue/flows/process-media-item/enqueue-process-media-item.ts"),
  ]);

  await clearProcessingJobs(itemsToProcess);

  for (const itemToProcess of itemsToProcess) {
    await enqueueProcessMediaItem({ id: itemToProcess.id, fanOut: false });
  }

  // Riven doesn't plan when to look a paused show up again for new episodes
  if (await isInAiringShow(item)) {
    await enqueueProcessItemRequest({ item: itemRequest });
  }

  publishItemRequestChange(itemRequest);

  logger.info(`Resumed ${chalk.bold(item.fullTitle)}.`);

  return item;
}
