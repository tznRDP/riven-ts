import {
  MediaItemDownloadCacheCheckRequestedEvent,
  MediaItemDownloadCacheCheckRequestedResponse,
} from "@repo/util-plugin-sdk/schemas/events/media-item.download.cache-check-requested.event";

import { describeProvider } from "#message-queue/flows/process-media-item/steps/download/steps/find-valid-torrent/utilities/describe-provider.ts";
import { getPluginProviderList } from "#message-queue/flows/process-media-item/steps/download/steps/find-valid-torrent/utilities/get-plugin-provider-list.ts";
import { flow } from "#message-queue/flows/producer.ts";
import { runSingleJob } from "#message-queue/utilities/run-single-job.ts";
import { getPluginEventSubscribers } from "#state-machines/main-runner/utilities/get-plugin-event-subscribers.ts";
import { logger } from "#utilities/logger/logger.ts";

import type { ValidPluginMap } from "#types/plugins.ts";
import type { RivenPlugin } from "@repo/util-plugin-sdk";
import type { DebridFile } from "@repo/util-plugin-sdk/schemas/torrents/debrid-file";
import type { UUID } from "node:crypto";

/** How long a downloader gets to answer, so the list doesn't hang on one */
const CACHE_CHECK_TIMEOUT_MS = 30_000;

/**
 * Asks one downloader, on each of its providers, which of the releases it has
 * cached, adding their files to `cachedFiles`.
 */
async function checkPluginCache(
  plugin: RivenPlugin,
  pluginName: string,
  infoHashes: string[],
  mediaItemId: UUID,
  cachedFiles: Map<string, DebridFile[]>,
) {
  const { providers } = plugin.hooks[
    "riven.media-item.download.provider-list-requested"
  ]
    ? await getPluginProviderList(pluginName)
    : { providers: [null] };

  for (const provider of providers) {
    const node = await flow.addPluginJob(
      MediaItemDownloadCacheCheckRequestedEvent,
      MediaItemDownloadCacheCheckRequestedResponse,
      `Find cached releases for a manual scrape on ${pluginName}${describeProvider("on", provider)}`,
      pluginName,
      { infoHashes, provider },
      {},
      [],
      { mediaItemId },
    );
    const result = await runSingleJob(node.job, CACHE_CHECK_TIMEOUT_MS);

    for (const [infoHash, files] of Object.entries(result)) {
      if (files.length > 0) {
        cachedFiles.set(infoHash, files);
      }
    }
  }
}

/**
 * Asks every downloader that can check its cache which of the releases it has
 * cached.
 *
 * @returns The cached releases' files by info hash, or `null` when no
 * downloader could be asked
 */
export async function checkCachedReleases(
  infoHashes: string[],
  plugins: ValidPluginMap,
  mediaItemId: UUID,
) {
  const cachedFiles = new Map<string, DebridFile[]>();

  if (infoHashes.length === 0) {
    return cachedFiles;
  }

  let hasAnswer = false;

  for (const plugin of getPluginEventSubscribers(
    "riven.media-item.download.cache-check-requested",
    plugins,
  )) {
    const pluginName = plugin.name.description;

    if (!pluginName) {
      continue;
    }

    try {
      await checkPluginCache(
        plugin,
        pluginName,
        infoHashes,
        mediaItemId,
        cachedFiles,
      );

      hasAnswer = true;
    } catch (error) {
      logger.warn(
        `Couldn't check ${pluginName}'s cache for a manual scrape: ${String(error)}`,
      );
    }
  }

  return hasAnswer ? cachedFiles : null;
}
