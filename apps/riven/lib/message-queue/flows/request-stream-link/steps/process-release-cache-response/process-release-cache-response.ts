import { MediaItemDownloadCacheCheckRequestedResponse } from "@repo/util-plugin-sdk/schemas/events/media-item.download.cache-check-requested.event";

import { UnrecoverableError } from "bullmq";
import assert from "node:assert";
import { z } from "zod";

import { filterChildrenFailure } from "#message-queue/utilities/filter-children-failure.ts";
import { filterChildrenValues } from "#message-queue/utilities/filter-children-values.ts";

import type { StepContext } from "#message-queue/flows/request-stream-link/request-stream-link.processor.ts";

/**
 * Adds the release to the debrid service again when the service still has it cached, or has
 * Riven pick another release when it doesn't. When the downloader couldn't say, nothing is
 * changed and the link fails as it would have: the next try asks again.
 */
export async function processReleaseCacheResponse({
  job,
  mediaEntry,
}: StepContext) {
  const { refreshStatusCode, releaseCacheCheckJobId } = job.data;

  assert.ok(
    refreshStatusCode,
    new UnrecoverableError(
      "The failed status code is required to check whether the release is cached",
    ),
  );

  const failure = `Plugin failed to generate stream link for ${mediaEntry.path} with status code ${refreshStatusCode.toString()}`;

  const { success, data, error } =
    MediaItemDownloadCacheCheckRequestedResponse.safeParse(
      filterChildrenValues(
        await job.getChildrenValues(),
        "riven.media-item.download.cache-check-requested",
        mediaEntry.plugin,
        releaseCacheCheckJobId,
      ),
    );

  if (!success) {
    const failureReason = filterChildrenFailure(
      await job.getIgnoredChildrenFailures(),
      "riven.media-item.download.cache-check-requested",
      mediaEntry.plugin,
      releaseCacheCheckJobId,
    );

    throw new UnrecoverableError(
      `${failure}, and checking whether its release is still cached failed: ${failureReason ?? z.prettifyError(error)}`,
    );
  }

  const mediaItem = await mediaEntry.mediaItem.loadOrFail();
  const activeStream = await mediaItem.activeStream?.loadOrFail();

  if (!activeStream) {
    throw new UnrecoverableError(
      `${failure}, and it has no active stream to check`,
    );
  }

  const isCached = Boolean(data[activeStream.infoHash]?.length);

  await job.updateData({
    ...job.data,
    step: isCached ? "refresh-download" : "replace-release",
  });
}
