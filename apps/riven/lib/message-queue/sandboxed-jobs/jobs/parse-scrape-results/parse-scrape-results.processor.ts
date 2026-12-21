import { parse } from "@repo/util-rank-torrent-name/parser";

import { createSandboxedJobProcessor } from "#message-queue/sandboxed-jobs/utilities/create-sandboxed-job.processor.ts";
import { logger } from "#utilities/logger/logger.ts";

import {
  ParseScrapeResultsSandboxedJob,
  parseScrapeResultsProcessorSchema,
} from "./parse-scrape-results.schema.ts";
import {
  SkippedTorrentError,
  validateTorrent,
} from "./utilities/validate-torrent.ts";

import type { ParsedData } from "@repo/util-rank-torrent-name";

export default createSandboxedJobProcessor(
  ParseScrapeResultsSandboxedJob,
  parseScrapeResultsProcessorSchema.implementAsync(async ({ job }) => {
    const children = await job.getChildrenValues();

    const childResults = Object.values(children);

    // Aggregate results from all scrapers, deduping by hash (which should be consistent across scrapers)
    const aggregatedResults: Record<string, string> = {};

    for (const scrapeResult of childResults) {
      Object.assign(aggregatedResults, scrapeResult.results);
    }

    const foundCount = Object.keys(aggregatedResults).length;

    if (foundCount === 0) {
      return {
        id: job.data.id,
        results: {},
        foundCount,
      };
    }

    const validResults = new Map<string, ParsedData>();

    for (const [hash, rawTitle] of Object.entries(aggregatedResults)) {
      try {
        const parsedData = parse(rawTitle);

        await validateTorrent(job.data.id, parsedData, hash);

        validResults.set(hash, parsedData);
      } catch (error) {
        if (error instanceof SkippedTorrentError) {
          logger.silly(error.message);
        } else {
          logger.debug(
            `Failed to parse torrent ${rawTitle} (${hash}) for ${job.name}`,
            { err: error },
          );
        }
      }
    }

    return {
      id: job.data.id,
      results: Object.fromEntries(validResults),
      foundCount,
    };
  }),
);
