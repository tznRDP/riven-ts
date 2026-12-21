import { MediaItemScrapeRequestedEvent } from "@repo/util-plugin-sdk/schemas/events/media-item.scrape-requested.event";

import { flow } from "#message-queue/flows/producer.ts";
import {
  ParseScrapeResultsSandboxedJob,
  createParseScrapeResultsJob,
} from "#message-queue/sandboxed-jobs/jobs/parse-scrape-results/parse-scrape-results.schema.ts";
import { createPluginFlowJob } from "#message-queue/utilities/create-flow-plugin-job.ts";
import { runSingleJob } from "#message-queue/utilities/run-single-job.ts";
import { getPluginEventSubscribers } from "#state-machines/main-runner/utilities/get-plugin-event-subscribers.ts";

import type { ValidPluginMap } from "#types/plugins.ts";
import type { MediaItem } from "@repo/util-plugin-sdk/dto/entities";

/** How long the scrapers get, so one that hangs doesn't hang the window */
const SCRAPE_TIMEOUT_MS = 120_000;

/**
 * Asks every scraper for an item's releases now, and parses what they find
 * the way Riven's scrape step does. Nothing about the item changes: saving
 * the releases is up to the caller.
 *
 * @returns The parsed releases the scrapers found that fit the item, by info
 * hash, and how many they found in all
 */
export async function scrapeReleases(item: MediaItem, plugins: ValidPluginMap) {
  const rivenContext = { mediaItemId: item.id };

  const node = await flow.add(
    createParseScrapeResultsJob(
      `Parse a manual re-scrape of ${item.fullTitle}`,
      { id: item.id, title: item.fullTitle },
      {
        children: getPluginEventSubscribers(
          "riven.media-item.scrape.requested",
          plugins,
        ).map((plugin) =>
          createPluginFlowJob(
            MediaItemScrapeRequestedEvent,
            `Re-scrape ${item.fullTitle} for a manual scrape`,
            plugin.name.description ?? "unknown",
            { item },
            // A scraper that fails shouldn't lose what the others found
            { ignoreDependencyOnFailure: true },
            [],
            rivenContext,
          ),
        ),
        opts: { rivenContext },
      },
    ),
  );

  const { results, foundCount } =
    ParseScrapeResultsSandboxedJob.shape.output.parse(
      await runSingleJob(node.job, SCRAPE_TIMEOUT_MS),
    );

  return { results, foundCount };
}
