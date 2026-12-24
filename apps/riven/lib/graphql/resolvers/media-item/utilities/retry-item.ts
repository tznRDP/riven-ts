import chalk from "chalk";
import assert from "node:assert";

import type { MediaItemActionTools } from "./media-item-action-tools.ts";
import type { MediaItemState } from "@repo/util-plugin-sdk/dto/enums/media-item-state.enum";
import type { UUID } from "node:crypto";

/** Why there's nothing to retry, for the states that say more than that nothing is missing. */
const reasonsNotToRetry: Partial<Record<MediaItemState, string>> = {
  paused: "It's paused",
  unreleased: "It isn't out yet",
};

/**
 * Has Riven look again, right away, for what an item is missing, with all its
 * tries back. Unlike a reset, it keeps the files and releases the item has.
 *
 * @throws If the item isn't missing anything Riven can look for
 * @returns The item
 */
export async function retryItem(
  id: UUID,
  { logger, mediaItemService }: MediaItemActionTools,
) {
  const items = await mediaItemService.renewTries(id);
  const item = await mediaItemService.getMediaItemById(id);
  const itemsToRetry = await mediaItemService.getItemsToRetry(id);

  assert.ok(
    itemsToRetry.length > 0,
    reasonsNotToRetry[item.state] ?? "Nothing is missing",
  );

  // Loaded here, as they need Riven's settings, which aren't there while the schema is generated
  const [{ clearProcessingJobs }, { enqueueProcessMediaItem }] =
    await Promise.all([
      import("#message-queue/flows/process-item-request/utilities/clear-processing-jobs.ts"),
      import("#message-queue/flows/process-media-item/enqueue-process-media-item.ts"),
    ]);

  // A try that's waiting for its turn would keep the new one from starting
  await clearProcessingJobs(items);

  for (const itemToRetry of itemsToRetry) {
    await enqueueProcessMediaItem({ id: itemToRetry.id, fanOut: false });
  }

  logger.info(
    `Retrying ${chalk.bold(item.fullTitle)}, which has all its tries back.`,
  );

  return item;
}
