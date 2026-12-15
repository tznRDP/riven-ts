import { flow } from "#message-queue/flows/producer.ts";
import { createMapItemsToFilesJob } from "#message-queue/sandboxed-jobs/jobs/map-items-to-files/map-items-to-files.schema.ts";

import { createValidateTorrentFilesJob } from "./validate-torrent-files.schema.ts";

import type { ValidateTorrentFilesSandboxedJob } from "./validate-torrent-files.schema.ts";
import type { DebridFile } from "@repo/util-plugin-sdk/schemas/torrents/debrid-file";
import type { ParentOptions, TypedJobNode } from "bullmq";
import type { UUID } from "node:crypto";

export interface EnqueueValidateTorrentFilesInput {
  parent: ParentOptions;
  mediaItemId: UUID;
  infoHash: string;
  files: DebridFile[];
  isCacheCheck: boolean;
  /**
   * Set for a release picked by hand, which gets lighter checks. Its jobs run
   * afresh instead of reusing the results of earlier attempts.
   */
  manualScrapeAttemptId?: string;
}

export async function enqueueValidateTorrentFiles({
  parent,
  infoHash,
  files,
  mediaItemId,
  isCacheCheck,
  manualScrapeAttemptId,
}: EnqueueValidateTorrentFilesInput): Promise<
  TypedJobNode<
    ValidateTorrentFilesSandboxedJob["input"],
    ValidateTorrentFilesSandboxedJob["output"]
  >
> {
  const rivenContext = { mediaItemId };
  const attemptSuffix = manualScrapeAttemptId
    ? `-manual-${manualScrapeAttemptId}`
    : "";

  const mapItemsToFilesNode = createMapItemsToFilesJob(
    `Mapping items to file indexes for ${infoHash}`,
    { files },
    {
      opts: {
        jobId: `${mediaItemId}-${infoHash}-map-items-to-files-${isCacheCheck ? "cached" : "downloaded"}${attemptSuffix}`,
        removeDependencyOnFailure: true,
        rivenContext,
      },
    },
  );

  const rootNode = createValidateTorrentFilesJob(
    `Validating torrent files for ${infoHash}`,
    {
      infoHash,
      id: mediaItemId,
      isCacheCheck,
      ...(manualScrapeAttemptId !== undefined && { isManualScrape: true }),
    },
    {
      opts: {
        jobId: `${mediaItemId}-${infoHash}-validate-torrent-files-${isCacheCheck ? "cached" : "downloaded"}${attemptSuffix}`,
        parent,
        removeDependencyOnFailure: true,
        rivenContext,
      },
      children: [mapItemsToFilesNode],
    },
  );

  return flow.add(rootNode);
}
