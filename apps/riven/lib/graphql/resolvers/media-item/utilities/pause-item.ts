import { MediaItemState } from "@repo/util-plugin-sdk/dto/enums/media-item-state.enum";

import chalk from "chalk";
import assert from "node:assert";

import { publishItemRequestChange } from "#graphql/pubsub.ts";

import type { MediaItemActionTools } from "./media-item-action-tools.ts";
import type { MediaItem } from "@repo/util-plugin-sdk/dto/entities";
import type { UUID } from "node:crypto";

/** The states in which Riven is still after an item, or after part of it. */
const pausableStates = MediaItemState.exclude([
  "failed",
  "completed",
  "paused",
  "unreleased",
]);

export function isPausable(item: MediaItem) {
  return pausableStates.safeParse(item.state).success;
}

/**
 * Has Riven leave an item alone, with everything it's missing or still to come
 * under it, until it's resumed or a release is picked for it by hand. The files
 * it has are kept.
 *
 * @throws If Riven isn't after the item
 * @returns The item
 */
export async function pauseItem(
  id: UUID,
  { logger, mediaItemService }: MediaItemActionTools,
) {
  const item = await mediaItemService.getMediaItemById(id);

  assert.ok(
    isPausable(item),
    `${item.fullTitle} is ${item.state.replaceAll("_", " ")}, so there's nothing to pause`,
  );

  const pausedItems = await mediaItemService.pauseMediaItem(id);

  // Loaded here, as the queue connects to Redis when it's loaded
  const { clearProcessingJobs } =
    await import("#message-queue/flows/process-item-request/utilities/clear-processing-jobs.ts");

  // What Riven was doing for them would go on otherwise
  await clearProcessingJobs(pausedItems);

  publishItemRequestChange(await item.itemRequest.loadOrFail());

  logger.info(
    `Paused ${chalk.bold(item.fullTitle)}, so Riven leaves it alone until it's resumed.`,
  );

  return mediaItemService.getMediaItemById(id);
}
