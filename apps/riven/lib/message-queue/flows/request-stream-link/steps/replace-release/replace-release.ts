import { UnrecoverableError } from "bullmq";

import { enqueueProcessMediaItem } from "#message-queue/flows/process-media-item/enqueue-process-media-item.ts";
import { logger } from "#utilities/logger/logger.ts";

import type { StepContext } from "#message-queue/flows/request-stream-link/request-stream-link.processor.ts";

/**
 * Has Riven pick another release for the media entry's item, and every item using the same
 * release, as the debrid service no longer has it cached. The release isn't blacklisted, as
 * that can change: the items are reset and processed again like a new request, and the
 * download step only takes cached releases. What replaced it is logged once its download is
 * done (see `settleReleaseReplacements`).
 */
export async function replaceRelease({
  mediaEntry,
  streamService,
}: StepContext): Promise<never> {
  try {
    const mediaItem = await mediaEntry.mediaItem.loadOrFail({
      populate: ["filesystemEntries:ref"],
    });

    const { items, stream } = await streamService.resetItemsUsingActiveStream({
      mediaItem,
      provider: mediaEntry.provider,
      plugin: mediaEntry.plugin,
    });

    const release = stream.parsedData.rawTitle;
    const reason = `${release} isn't cached on ${mediaEntry.provider ?? mediaEntry.plugin} anymore`;
    // As the VFS logs it, so its errors and these lines name the same file
    const vfsPath = `/${mediaEntry.baseDirectory}/${mediaEntry.path}`;

    const itemsToReprocess = await streamService.calculateItemsToReprocess(
      new Set(items),
    );

    for (const item of itemsToReprocess) {
      await streamService.noteReleaseReplacement(item.id, {
        path: vfsPath,
        release,
        reason,
        isFailureLogged: false,
      });

      await enqueueProcessMediaItem({ id: item.id });
    }

    logger.info(`Getting another release for ${vfsPath}: ${reason}`);

    throw new UnrecoverableError(
      `Getting another release for ${vfsPath}: ${reason}`,
    );
  } catch (error) {
    if (error instanceof UnrecoverableError) {
      throw error;
    }

    throw new UnrecoverableError(
      `Failed to get another release for ${mediaEntry.path}: ${String(error)}`,
    );
  }
}
