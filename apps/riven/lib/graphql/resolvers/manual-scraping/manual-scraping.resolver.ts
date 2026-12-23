import { RequirePermissions } from "@repo/util-plugin-sdk";
import { parse } from "@repo/util-rank-torrent-name/parser";

import chalk from "chalk";
import assert from "node:assert";
import {
  Arg,
  Authorized,
  Ctx,
  ID,
  Int,
  Mutation,
  Query,
  Resolver,
  Root,
  Subscription,
} from "type-graphql";

import { parseMagnetLink } from "#database/services/stream/utilities/parse-magnet-link.ts";
import { mediaItemActionPermissions } from "#graphql/auth/media-item-action-permissions.ts";
import { CoreContext } from "#graphql/decorators/core-context.ts";
import { RequestItemInput } from "#graphql/resolvers/item-request/inputs/request-item.input.ts";
import { subscribeToQueueView } from "#graphql/resolvers/queue/utilities/queue-live-pollers.ts";
import { clearDeduplicationJob } from "#message-queue/utilities/clear-deduplication-job.ts";

import { StartManualScrapeInput } from "./inputs/start-manual-scrape.input.ts";
import { ManualRescrapeResult } from "./types/manual-rescrape-result.type.ts";
import { ManualScrapeFiles } from "./types/manual-scrape-files.type.ts";
import { ManualScrapeProgress } from "./types/manual-scrape-progress.type.ts";
import { ManualScrapeRelease } from "./types/manual-scrape-release.type.ts";
import {
  loadManualScrapeProgress,
  manualScrapeQueueName,
} from "./utilities/load-manual-scrape-progress.ts";

import type { ApolloServerContext } from "#graphql/context.ts";
import type { LiveEmission } from "#graphql/resolvers/queue/utilities/live-poller.ts";
import type { Stream } from "@repo/util-plugin-sdk/dto/entities";
import type { UUID } from "node:crypto";
import type { SubscribeResolverData } from "type-graphql";

/**
 * How long to wait for an item added for a manual scrape to be indexed:
 * enough for a long show, and short of the 100 seconds a Cloudflare Tunnel
 * waits for an answer.
 */
const INDEX_TIMEOUT_MS = 75_000;

/** Lowercases an info hash, checking that it is one */
function toInfoHash(value: string) {
  const infoHash = value.trim().toLowerCase();

  assert.ok(
    /^[\da-f]{40}$/u.test(infoHash),
    `${value} isn't a valid info hash`,
  );

  return infoHash;
}

/**
 * What Riven reads from a release's name now, so a change to how names are
 * read shows on releases found before it. What it read when it found the
 * release, if the name can't be read now.
 */
function readReleaseName({ parsedData }: Stream) {
  try {
    return parse(parsedData.rawTitle);
  } catch {
    return parsedData;
  }
}

@Authorized()
@Resolver()
export class ManualScrapingResolver {
  @RequirePermissions(mediaItemActionPermissions.manualScrape)
  @Query(() => [ManualScrapeRelease], {
    description:
      "The releases Riven has for a media item, to pick from when scraping by hand: the one in use first, then the cached ones in the order Riven ranks them, then the rest.",
  })
  public async manualScrapeReleases(
    @Arg("mediaItemId", () => ID) mediaItemId: UUID,
    @CoreContext() { services }: CoreContext,
    @Ctx() { plugins }: ApolloServerContext,
  ): Promise<ManualScrapeRelease[]> {
    const { mediaItem, streams, blacklistedInfoHashes, activeInfoHash } =
      await services.streamService.getMediaItemReleases(mediaItemId);
    // Loaded when needed: the queue connects to Redis when it's loaded, and
    // the ranking reads Riven's settings, which building the schema has none of
    const [{ checkCachedReleases }, { rankReleases }] = await Promise.all([
      import("./utilities/check-cached-releases.ts"),
      import("./utilities/rank-releases.ts"),
    ]);
    const cachedFiles = await checkCachedReleases(
      streams.map(({ infoHash }) => infoHash),
      plugins,
      mediaItem.id,
    );
    const ranks = await rankReleases(streams, mediaItem, services);

    const releases = streams.map((stream) => {
      const files = cachedFiles?.get(stream.infoHash);

      return {
        stream,
        parsedData: readReleaseName(stream),
        isCurrent: stream.infoHash === activeInfoHash,
        isBlacklisted: blacklistedInfoHashes.has(stream.infoHash),
        isCached: cachedFiles ? files !== undefined : null,
        size: files ? files.reduce((total, { size }) => total + size, 0) : null,
        rank: ranks.get(stream.infoHash)?.rank ?? null,
        filteredReason: ranks.get(stream.infoHash)?.filteredReason ?? null,
      };
    });

    return releases.toSorted(
      (a, b) =>
        Number(b.isCurrent) - Number(a.isCurrent) ||
        Number(a.isCached === false) - Number(b.isCached === false) ||
        Number(a.rank === null) - Number(b.rank === null) ||
        (b.rank ?? 0) - (a.rank ?? 0) ||
        a.stream.parsedData.rawTitle.localeCompare(
          b.stream.parsedData.rawTitle,
        ),
    );
  }

  @RequirePermissions({ item: ["request", "scrape"] })
  @Mutation(() => ID, {
    description:
      "Adds a movie or a show that isn't in the library yet for a manual scrape: Riven indexes it, then leaves it paused, so nothing is scraped or downloaded until a release is picked for it by hand, or it's resumed. A show is added whole, or with the seasons asked for. Returns the ID of the movie or the show, or of the season or episode given.",
  })
  public async requestItemForManualScrape(
    @Arg("input", () => RequestItemInput) input: RequestItemInput,
    @Arg("seasonNumber", () => Int, { nullable: true })
    seasonNumber: number | null | undefined,
    @Arg("episodeNumber", () => Int, { nullable: true })
    episodeNumber: number | null | undefined,
    @CoreContext() { services: { itemRequestService } }: CoreContext,
    @Ctx() { logger }: ApolloServerContext,
  ) {
    const externalIds = {
      tmdbId: input.tmdbId ?? null,
      imdbId: input.imdbId ?? null,
      tvdbId: input.tvdbId ?? null,
    };

    assert.ok(
      !(await itemRequestService.getItemRequestByExternalIds(externalIds)),
      "It's already in the library",
    );

    const { item: itemRequest } =
      input.type === "movie"
        ? await itemRequestService.requestMovie(
            { ...externalIds, requestedBy: input.requestedBy },
            "paused",
          )
        : await itemRequestService.requestShow(
            {
              ...externalIds,
              requestedBy: input.requestedBy,
              seasons: input.requestedSeasons ?? null,
            },
            "paused",
          );

    // Loaded when needed, as the queue connects to Redis when it's loaded
    const [{ enqueueProcessItemRequest }, { runSingleJob }] = await Promise.all(
      [
        import("#message-queue/flows/process-item-request/enqueue-process-item-request.ts"),
        import("#message-queue/utilities/run-single-job.ts"),
      ],
    );

    try {
      const node = await enqueueProcessItemRequest({ item: itemRequest });

      await runSingleJob(node.job, INDEX_TIMEOUT_MS);

      const rootItem = await itemRequestService.getRequestedMediaItem(
        itemRequest.id,
        {},
      );
      const mediaItem = await itemRequestService.getRequestedMediaItem(
        itemRequest.id,
        { seasonNumber, episodeNumber },
      );

      logger.info(
        `Manual scrape: added ${chalk.bold(rootItem.fullTitle)} to the library, paused`,
      );

      return mediaItem.id;
    } catch (error) {
      const label = itemRequest.externalIdsLabel.join(" | ");

      logger.warn(
        `Manual scrape: couldn't add [${label}] to the library: ${String(error)}`,
      );

      // Nothing is left behind, so it can be added again, or requested
      await Promise.all([
        itemRequestService
          .getItemRequestById(itemRequest.id)
          .then(async (request) =>
            itemRequestService.removeItemRequest(request),
          )
          .catch((cleanupError: unknown) => {
            logger.error(
              `Manual scrape: couldn't take [${label}] out of the library again`,
              { err: cleanupError },
            );
          }),
        clearDeduplicationJob(
          "process-item-request",
          `process-item-request-${itemRequest.id}`,
        ).catch((cleanupError: unknown) => {
          logger.error(
            `Manual scrape: couldn't remove the job indexing [${label}]`,
            { err: cleanupError },
          );
        }),
      ]);

      throw error;
    }
  }

  @RequirePermissions(mediaItemActionPermissions.manualScrape)
  @Mutation(() => ManualRescrapeResult, {
    description:
      "Asks the scrapers for a media item's releases again, now, and saves the ones that fit it that Riven didn't have. The item's state and Riven's own scraping stay as they were.",
  })
  public async rescrapeReleases(
    @Arg("mediaItemId", () => ID) mediaItemId: UUID,
    @CoreContext() {
      services: { mediaItemService, scraperService },
    }: CoreContext,
    @Ctx() { logger, plugins }: ApolloServerContext,
  ) {
    const item = await mediaItemService.getMediaItemById(mediaItemId);

    assert.ok(item.isRequested, `${item.fullTitle} hasn't been requested`);

    // Loaded when needed, as the queue connects to Redis when it's loaded
    const { scrapeReleases } = await import("./utilities/scrape-releases.ts");
    const { results, foundCount } = await scrapeReleases(item, plugins);
    const fittingCount = Object.keys(results).length;
    const newCount = await scraperService.addScrapedReleases(item.id, results);

    logger.info(
      `Manual scrape: re-scraped ${chalk.bold(item.fullTitle)}. The scrapers found ${foundCount.toString()} releases, ${fittingCount.toString()} of them fit it, and ${newCount.toString()} of those were new`,
    );

    return {
      foundCount,
      fittingCount,
      newCount,
    } satisfies ManualRescrapeResult;
  }

  @RequirePermissions(mediaItemActionPermissions.manualScrape)
  @Query(() => ManualScrapeFiles, {
    description:
      "A release's video files, mapped to episodes the way Riven would, for a manual scrape of a show, a season or an episode. The files come from a downloader's cache, so nothing is downloaded, and an uncached release has none.",
  })
  public async manualScrapeFiles(
    @Arg("mediaItemId", () => ID) mediaItemId: UUID,
    @Arg("infoHash", () => ID) rawInfoHash: string,
    @CoreContext() { services: { mediaItemService } }: CoreContext,
    @Ctx() { plugins }: ApolloServerContext,
  ): Promise<ManualScrapeFiles> {
    const infoHash = toInfoHash(rawInfoHash);
    const item = await mediaItemService.getMediaItemById(mediaItemId);
    const itemEpisodes = await mediaItemService.getManualScrapeEpisodes(
      item.id,
    );
    const episodes = itemEpisodes.map((episode) => ({
      seasonNumber: episode.season.getProperty("number"),
      number: episode.number,
      absoluteNumber: episode.absoluteNumber,
      title: episode.title,
    }));

    const [{ checkCachedReleases }, { proposeFileMapping }] = await Promise.all(
      [
        import("./utilities/check-cached-releases.ts"),
        import("./utilities/propose-file-mapping.ts"),
      ],
    );

    const cachedFiles = await checkCachedReleases([infoHash], plugins, item.id);
    const files = cachedFiles?.get(infoHash);

    let isCached: boolean | null = null;

    if (cachedFiles) {
      isCached = files !== undefined;
    }

    return {
      isCached,
      files: files ? proposeFileMapping(files, episodes) : [],
      episodes,
    };
  }

  @RequirePermissions(mediaItemActionPermissions.manualScrape)
  @Mutation(() => ID, {
    description:
      "Downloads a release picked by hand for a media item, whether Riven would pick it or not. It replaces the files the item has for the episodes it covers, and takes the release off the blacklist. Anything Riven is already doing for the item is stopped. Returns the ID to follow `manualScrapeProgress` with.",
  })
  public async startManualScrape(
    @Arg("input", () => StartManualScrapeInput)
    { mediaItemId, infoHash: rawInfoHash, files }: StartManualScrapeInput,
    @CoreContext() {
      services: { mediaItemService, streamService },
    }: CoreContext,
    @Ctx() { logger }: ApolloServerContext,
  ) {
    const infoHash = toInfoHash(rawInfoHash);
    const item = await mediaItemService.getMediaItemById(mediaItemId);

    assert.ok(item.isRequested, `${item.fullTitle} hasn't been requested`);

    if (files) {
      assert.ok(item.type !== "movie", "A movie's files aren't mapped by hand");
      assert.ok(
        files.length > 0 &&
          files.every(({ episodeNumbers }) => episodeNumbers.length > 0),
        "Every file mapped by hand needs an episode",
      );
    }

    const stream = await streamService.prepareManualScrape(item.id, infoHash);

    const { enqueueProcessMediaItem } =
      await import("#message-queue/flows/process-media-item/enqueue-process-media-item.ts");

    await clearDeduplicationJob(
      "process-media-item",
      `process-${item.type}-${item.id}`,
    );

    const nodes = await enqueueProcessMediaItem({
      id: item.id,
      step: "download",
      isRootItem: mediaItemService.rootItemTypes.has(item.type),
      fanOut: false,
      manualScrape: {
        infoHash,
        ...(files && {
          files: files.map(({ path, seasonNumber, episodeNumbers }) => ({
            path,
            seasonNumber,
            episodeNumbers,
          })),
        }),
      },
    });

    const mappedByHand = files
      ? `, with ${files.length.toString()} file(s) mapped by hand`
      : "";

    logger.info(
      `Manual scrape: getting ${chalk.bold(stream.parsedData.rawTitle)} (${infoHash}) for ${chalk.bold(item.fullTitle)}${mappedByHand}`,
    );

    const attemptId = nodes?.[0]?.job.id;

    assert.ok(attemptId, `No job was added for ${item.fullTitle}`);

    return attemptId;
  }

  @RequirePermissions(mediaItemActionPermissions.manualScrape)
  @Subscription(() => ManualScrapeProgress, {
    description:
      "Emits how getting a release picked by hand is going straight away, and again whenever that changes, until it's done, it failed or it was stopped.",
    subscribe: async ({
      args: { attemptId },
    }: SubscribeResolverData<unknown, { attemptId: string }>) =>
      subscribeToQueueView(
        JSON.stringify(["manualScrape", attemptId]),
        manualScrapeQueueName,
        async () => loadManualScrapeProgress(attemptId),
      ),
  })
  public manualScrapeProgress(
    @Arg("attemptId", () => ID, {
      description: "The ID `startManualScrape` returned.",
    })
    _attemptId: string,
    @Root() emission: LiveEmission<ManualScrapeProgress>,
  ): ManualScrapeProgress {
    // While Redis can't be read, it's as good as still going
    return emission.kind === "snapshot"
      ? emission.value
      : { status: "in-progress", failureReason: null };
  }

  @RequirePermissions(mediaItemActionPermissions.manualScrape)
  @Mutation(() => ID, {
    description:
      "Adds a release from a magnet link, or a bare info hash, to a media item's releases, and returns its info hash.",
  })
  public async addMagnetRelease(
    @Arg("mediaItemId", () => ID) mediaItemId: UUID,
    @Arg("magnet", () => String) magnet: string,
    @CoreContext() { services: { streamService } }: CoreContext,
  ) {
    const stream = await streamService.addMediaItemRelease(
      mediaItemId,
      parseMagnetLink(magnet),
    );

    return stream.infoHash;
  }

  @RequirePermissions(mediaItemActionPermissions.manualScrape)
  @Mutation(() => Boolean, {
    description:
      "Takes a release off the blacklist, for every item it was blacklisted for.",
  })
  public async unblacklistStream(
    @Arg("infoHash", () => ID) infoHash: string,
    @CoreContext() { services: { streamService } }: CoreContext,
    @Ctx() { logger }: ApolloServerContext,
  ) {
    const removedCount = await streamService.unblacklistStream(
      toInfoHash(infoHash),
    );

    logger.info(
      `Took ${infoHash} off the blacklist (${removedCount.toString()} ${removedCount === 1 ? "entry" : "entries"})`,
    );

    return true;
  }
}
