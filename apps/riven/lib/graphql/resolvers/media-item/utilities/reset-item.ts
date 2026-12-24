import chalk from "chalk";

import { clearDeduplicationJob } from "#message-queue/utilities/clear-deduplication-job.ts";

import type { MediaItemActionTools } from "./media-item-action-tools.ts";
import type { UUID } from "node:crypto";

/**
 * Takes an item back to when it was requested, without files or releases, and
 * starts on it again.
 *
 * @returns Everything that was reset: the item, and its seasons and episodes
 */
export async function resetItem(
  id: UUID,
  { logger, mediaItemService }: MediaItemActionTools,
) {
  const item = await mediaItemService.getMediaItemById(id);
  const resetItems = await mediaItemService.resetMediaItem(item);

  const { enqueueProcessMediaItem } =
    await import("#message-queue/flows/process-media-item/enqueue-process-media-item.ts");

  await clearDeduplicationJob(
    "process-media-item",
    `process-${item.type}-${item.id}`,
  );

  await enqueueProcessMediaItem({
    id: item.id,
    isRootItem: mediaItemService.rootItemTypes.has(item.type),
    fanOut: false,
  });

  logger.info(
    `Reset ${chalk.bold(item.fullTitle)} and enqueued for processing.`,
  );

  return [...resetItems];
}
