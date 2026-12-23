import { DelayedError, UnrecoverableError } from "bullmq";
import chalk from "chalk";
import assert from "node:assert";

import { createJobParentConfig } from "#message-queue/utilities/create-job-parent-config.ts";
import { filterChildrenValues } from "#message-queue/utilities/filter-children-values.ts";
import { contextOf } from "#message-queue/utilities/job-context.ts";
import { getPluginEventSubscribers } from "#state-machines/main-runner/utilities/get-plugin-event-subscribers.ts";
import { logger } from "#utilities/logger/logger.ts";

import { findValidTorrentProcessorSchema } from "./find-valid-torrent.schema.ts";
import { attemptInfoHashDownload } from "./utilities/attempt-infohash-download.ts";
import { formatReattemptTime } from "./utilities/format-reattempt-time.ts";

import type { StreamService } from "#database/services/stream/stream.service.ts";
import type { JobContext } from "#message-queue/utilities/job-context.ts";
import type { FindValidTorrentFlow } from "./find-valid-torrent.schema.ts";
import type { RivenPlugin } from "@repo/util-plugin-sdk";
import type { MediaItem } from "@repo/util-plugin-sdk/dto/entities";
import type { Scope } from "@sentry/node";
import type { ParentOptions } from "bullmq";
import type { DateTime } from "luxon";

type FindValidTorrentJob = Parameters<
  FindValidTorrentFlow["processor"]
>[0]["job"];

export interface FindValidTorrentContext {
  job: FindValidTorrentJob;
  token: string;
  scope: Scope;
  mediaItem: MediaItem;
  infoHashes: string[];
  parent: ParentOptions;
  /**
   * The job's context, passed on to the child jobs it enqueues.
   */
  rivenContext: JobContext;
  streamService: StreamService;
  availableDownloaders: RivenPlugin[];
  /**
   * When a plugin indicates that a provider is rate limited,
   * we use this to delay the job until the rate limit is expected to be lifted, to avoid unnecessary attempts that are likely to fail.
   */
  rateLimitReattemptDatetime: DateTime | null;
  /**
   * A release picked by hand, which gets lighter checks on its files and
   * isn't blacklisted when a downloader refuses it.
   */
  manualScrape: FindValidTorrentJob["data"]["manualScrape"];
  /**
   * Why each downloader couldn't get a release picked by hand, in sentences
   * for the person who picked it.
   */
  failureReasons: string[];
}

export interface InfoHashAttemptState {
  didEncounterRateLimit: boolean;
}

/**
 * The info hashes of the item's releases, best first, from the job that ranked them.
 *
 * @throws {UnrecoverableError} If none of them passed the ranking
 */
async function getRankedInfoHashes(job: FindValidTorrentJob) {
  const childrenValues = filterChildrenValues(
    await job.getChildrenValues(),
    "download-item.rank-streams",
  );

  const [rankedStreams] = Object.values(childrenValues);

  if (!rankedStreams?.length) {
    throw new UnrecoverableError(
      `No streams found that match the ranking criteria for ${job.data.itemTitle}`,
    );
  }

  return rankedStreams.map((stream) => stream.hash);
}

export const findValidTorrentProcessor =
  findValidTorrentProcessorSchema.implementAsync(
    async (
      { job, scope, token },
      { services: { mediaItemService, streamService }, plugins },
    ) => {
      assert.ok(token);

      const {
        data: { id: mediaItemId, failedInfoHashes, manualScrape },
      } = job;

      const infoHashes = manualScrape
        ? [manualScrape.infoHash]
        : await getRankedInfoHashes(job);

      const mediaItem = await mediaItemService.getMediaItemById(mediaItemId);
      const uncheckedInfoHashes = new Set(infoHashes).difference(
        new Set(failedInfoHashes),
      );

      const context: FindValidTorrentContext = {
        job,
        token,
        scope,
        mediaItem,
        infoHashes,
        parent: createJobParentConfig(job),
        rivenContext: contextOf(job),
        streamService,
        availableDownloaders: getPluginEventSubscribers(
          "riven.media-item.download.requested",
          plugins,
        ),
        rateLimitReattemptDatetime: null,
        manualScrape,
        failureReasons: [],
      };

      for (const infoHash of uncheckedInfoHashes) {
        scope.setTag("riven.info-hash", infoHash);

        const { result, didEncounterRateLimit } = await attemptInfoHashDownload(
          context,
          infoHash,
        );

        if (result) {
          return result;
        }

        if (!didEncounterRateLimit) {
          logger.debug(
            `Info hash ${chalk.bold(infoHash)} failed validation for all plugins for ${mediaItem.type} ${chalk.bold(mediaItem.fullTitle)}`,
          );

          await job.log(`${infoHash} failed validation for all plugins`);

          await job.updateData({
            ...job.data,
            failedInfoHashes: [...job.data.failedInfoHashes, infoHash],
          });
        }
      }

      const { rateLimitReattemptDatetime } = context;

      if (job.data.failedInfoHashes.length === infoHashes.length) {
        logger.info(
          `All info hashes failed validation for ${mediaItem.type} ${chalk.bold(mediaItem.fullTitle)}; all plugins have been exhausted.`,
        );
      } else if (rateLimitReattemptDatetime) {
        logger.info(
          `Some hashes for ${chalk.bold(mediaItem.fullTitle)} were unable to download due to rate limits. Retrying in ${formatReattemptTime(rateLimitReattemptDatetime)}.`,
        );

        await job.moveToDelayed(rateLimitReattemptDatetime.toMillis(), token);

        throw new DelayedError();
      }

      if (manualScrape) {
        return {
          failureReason:
            context.failureReasons.join(" ") ||
            "Riven has no downloader to get it with.",
        };
      }

      return null;
    },
  );
