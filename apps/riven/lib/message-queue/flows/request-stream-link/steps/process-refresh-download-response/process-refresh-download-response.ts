import { MediaItemDownloadRequestedResponse } from "@repo/util-plugin-sdk/schemas/events/media-item.download-requested.event";

import { UnrecoverableError } from "bullmq";
import assert from "node:assert";
import { z } from "zod";

import { filterChildrenFailure } from "#message-queue/utilities/filter-children-failure.ts";
import { filterChildrenValues } from "#message-queue/utilities/filter-children-values.ts";
import { logger } from "#utilities/logger/logger.ts";

import type { StepContext } from "#message-queue/flows/request-stream-link/request-stream-link.processor.ts";

/**
 * Points the media entry, and every other entry from the same torrent, at its release added
 * again, then requests the stream link once more. When the release couldn't be added again,
 * everything is left as it was and the stream link request fails as it would have.
 */
export async function processRefreshDownloadResponse({
  job,
  mediaEntry,
  mediaEntryService,
}: StepContext) {
  const { refreshStatusCode, refreshDownloadJobId } = job.data;

  assert.ok(
    refreshStatusCode,
    new UnrecoverableError(
      "The failed status code is required to refresh a download",
    ),
  );

  const failure = `Plugin failed to generate stream link for ${mediaEntry.path} with status code ${refreshStatusCode.toString()}`;

  const { success, data, error } = MediaItemDownloadRequestedResponse.safeParse(
    filterChildrenValues(
      await job.getChildrenValues(),
      "riven.media-item.download.requested",
      mediaEntry.plugin,
      refreshDownloadJobId,
    ),
  );

  if (!success) {
    const failureReason = filterChildrenFailure(
      await job.getIgnoredChildrenFailures(),
      "riven.media-item.download.requested",
      mediaEntry.plugin,
      refreshDownloadJobId,
    );

    throw new UnrecoverableError(
      `${failure}, and adding its release again failed: ${failureReason ?? z.prettifyError(error)}`,
    );
  }

  if (!data.success) {
    const { statusCode, reason } = data;
    const why = reason ? ` (${reason})` : "";

    throw new UnrecoverableError(
      `${failure}, and adding its release again failed with status code ${statusCode.toString()}${why}`,
    );
  }

  const refreshedEntries = await mediaEntryService.refreshDownload(
    mediaEntry,
    data.data,
  );

  if (!refreshedEntries.some(({ id }) => id === mediaEntry.id)) {
    throw new UnrecoverableError(
      `${failure}, and its file ${mediaEntry.originalFilename} isn't in the release added again`,
    );
  }

  // The path as the VFS logs it, so its errors and this line name the same file
  logger.info(
    `Refreshed the stream link for /${mediaEntry.baseDirectory}/${mediaEntry.path} by adding the same release to ${mediaEntry.provider ?? mediaEntry.plugin} again (${refreshedEntries.length.toString()} ${refreshedEntries.length === 1 ? "file" : "files"} updated)`,
  );

  await job.updateData({
    ...job.data,
    step: "request-stream-link",
    streamLinkRequestedJobId: undefined,
  });
}
