import { clearDeduplicationJob } from "#message-queue/utilities/clear-deduplication-job.ts";

import type { ApolloServerContext } from "#graphql/context.ts";
import type { CoreContext } from "#graphql/decorators/core-context.ts";
import type { ItemRequest } from "@repo/util-plugin-sdk/dto/entities";

/**
 * Removes a request, everything it added to the library, and the jobs that are
 * still working on any of it.
 */
export async function removeRequest(
  itemRequest: ItemRequest,
  { sendEvent, services: { itemRequestService } }: CoreContext,
  logger: ApolloServerContext["logger"],
) {
  const title = await itemRequest.getMediaItemTitle();

  if (
    await clearDeduplicationJob(
      "process-item-request",
      `reindex-item-${itemRequest.id}`,
    )
  ) {
    logger.silly(
      `Removed jobs for item request ${itemRequest.id} from the process-item-request queue`,
    );
  }

  for (const item of await itemRequest.mediaItems.loadItems()) {
    if (
      await clearDeduplicationJob(
        "process-media-item",
        `process-${item.type}-${item.id}`,
      )
    ) {
      logger.silly(
        `Removed jobs for ${item.fullTitle} from the process-media-item queue`,
      );
    }
  }

  await itemRequestService.removeItemRequest(itemRequest);

  sendEvent({
    type: "riven.item-request.removed",
    item: itemRequest,
    title,
  });
}
