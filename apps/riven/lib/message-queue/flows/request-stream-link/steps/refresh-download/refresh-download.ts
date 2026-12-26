import {
  MediaItemDownloadRequestedEvent,
  MediaItemDownloadRequestedResponse,
} from "@repo/util-plugin-sdk/schemas/events/media-item.download-requested.event";

import { UnrecoverableError } from "bullmq";
import assert from "node:assert";

import { flow } from "#message-queue/flows/producer.ts";
import { createJobParentConfig } from "#message-queue/utilities/create-job-parent-config.ts";
import { maybeWaitForChildren } from "#message-queue/utilities/maybe-wait-for-children.ts";
import { logger } from "#utilities/logger/logger.ts";

import type { StepContext } from "#message-queue/flows/request-stream-link/request-stream-link.processor.ts";

/**
 * Adds the media entry's release to its debrid service again, for when the service lost the
 * torrent riven saved and can't make a link from it any more. It's only added again once the
 * service said it still has the release cached (see `checkReleaseCache`), so this doesn't
 * start a download there. With a downloader that can't check, it's up to the downloader.
 */
export async function refreshDownload({ job, token, mediaEntry }: StepContext) {
  const { refreshStatusCode } = job.data;

  assert.ok(
    refreshStatusCode,
    new UnrecoverableError(
      "The failed status code is required to refresh a download",
    ),
  );

  const failure = `Plugin failed to generate stream link for ${mediaEntry.path} with status code ${refreshStatusCode.toString()}`;

  if (!mediaEntry.providerDownloadId) {
    throw new UnrecoverableError(
      `${failure}, and the torrent it came from isn't known, so it can't be added again`,
    );
  }

  const mediaItem = await mediaEntry.mediaItem.loadOrFail();
  const activeStream = await mediaItem.activeStream?.loadOrFail();

  if (!activeStream) {
    throw new UnrecoverableError(
      `${failure}, and it has no active stream to add again`,
    );
  }

  logger.info(
    `Couldn't get a stream link for ${mediaEntry.path} (status code ${refreshStatusCode.toString()}). Adding its release to ${mediaEntry.provider ?? mediaEntry.plugin} again to refresh it`,
  );

  const refreshNode = await flow.addPluginJob(
    MediaItemDownloadRequestedEvent,
    MediaItemDownloadRequestedResponse,
    `Refresh download: ${mediaEntry.mediaItem.$.fullTitle}`,
    mediaEntry.plugin,
    { infoHash: activeStream.infoHash, provider: mediaEntry.provider },
    {
      parent: createJobParentConfig(job),
      ignoreDependencyOnFailure: true,
    },
  );

  await job.updateData({
    ...job.data,
    step: "process-refresh-download-response",
    refreshDownloadJobId: refreshNode.job.id,
  });

  await maybeWaitForChildren(job, token);
}
