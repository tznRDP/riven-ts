import {
  MediaItemDownloadCacheCheckRequestedEvent,
  MediaItemDownloadCacheCheckRequestedResponse,
} from "@repo/util-plugin-sdk/schemas/events/media-item.download.cache-check-requested.event";

import { UnrecoverableError } from "bullmq";
import assert from "node:assert";

import { flow } from "#message-queue/flows/producer.ts";
import { createJobParentConfig } from "#message-queue/utilities/create-job-parent-config.ts";
import { maybeWaitForChildren } from "#message-queue/utilities/maybe-wait-for-children.ts";
import { logger } from "#utilities/logger/logger.ts";

import type { StepContext } from "#message-queue/flows/request-stream-link/request-stream-link.processor.ts";

/**
 * Asks the media entry's downloader whether its debrid service still has the release cached,
 * before adding it again: adding one that isn't starts a download there, which can sit for
 * ever with no seeders. A downloader that can't tell decides when it's asked to add the
 * release again, as before.
 */
export async function checkReleaseCache({
  job,
  token,
  mediaEntry,
  plugins,
}: StepContext) {
  const { refreshStatusCode } = job.data;

  assert.ok(
    refreshStatusCode,
    new UnrecoverableError(
      "The failed status code is required to check whether the release is cached",
    ),
  );

  const downloader = plugins
    .values()
    .find(({ config }) => config.name.description === mediaEntry.plugin);

  if (
    !downloader?.config.hooks["riven.media-item.download.cache-check-requested"]
  ) {
    await job.updateData({
      ...job.data,
      step: "refresh-download",
    });

    return;
  }

  const mediaItem = await mediaEntry.mediaItem.loadOrFail();
  const activeStream = await mediaItem.activeStream?.loadOrFail();

  if (!activeStream) {
    throw new UnrecoverableError(
      `Plugin failed to generate stream link for ${mediaEntry.path} with status code ${refreshStatusCode.toString()}, and it has no active stream to check`,
    );
  }

  logger.info(
    `The stream link for ${mediaEntry.path} failed (status code ${refreshStatusCode.toString()}). Checking whether ${mediaEntry.provider ?? mediaEntry.plugin} still has its release cached`,
  );

  const cacheCheckNode = await flow.addPluginJob(
    MediaItemDownloadCacheCheckRequestedEvent,
    MediaItemDownloadCacheCheckRequestedResponse,
    `Check release cache: ${mediaEntry.mediaItem.$.fullTitle}`,
    mediaEntry.plugin,
    { infoHashes: [activeStream.infoHash], provider: mediaEntry.provider },
    {
      parent: createJobParentConfig(job),
      ignoreDependencyOnFailure: true,
    },
  );

  await job.updateData({
    ...job.data,
    step: "process-release-cache-response",
    releaseCacheCheckJobId: cacheCheckNode.job.id,
  });

  await maybeWaitForChildren(job, token);
}
