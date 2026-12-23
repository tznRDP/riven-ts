import { stripVTControlCharacters } from "node:util";

import { requireQueue } from "#graphql/resolvers/queue/utilities/require-queue.ts";

import type { ManualScrapeProgress } from "../types/manual-scrape-progress.type.ts";

/** The queue of the jobs that get the releases picked by hand */
export const manualScrapeQueueName = "process-media-item";

/**
 * How getting a release picked by hand is going, as told by the job doing it.
 * A job that's gone was removed to make room for something else, as finished
 * jobs are kept for a while.
 *
 * @param attemptId The ID `startManualScrape` gave the attempt, which is its job's
 */
export async function loadManualScrapeProgress(
  attemptId: string,
): Promise<ManualScrapeProgress> {
  const job = await requireQueue(manualScrapeQueueName).getJob(attemptId);

  switch (await job?.getState()) {
    case undefined:
    case "unknown": {
      return { status: "stopped", failureReason: null };
    }
    case "completed": {
      return { status: "succeeded", failureReason: null };
    }
    case "failed": {
      // The download's own reason, which the job's names the item in front of
      const failures = Object.values(
        (await job?.getIgnoredChildrenFailures()) ?? {},
      );

      return {
        status: "failed",
        failureReason: stripVTControlCharacters(
          failures.join(" ") || (job?.failedReason ?? ""),
        ),
      };
    }
    case "active":
    case "delayed":
    case "prioritized":
    case "waiting":
    case "waiting-children": {
      return { status: "in-progress", failureReason: null };
    }
  }
}
