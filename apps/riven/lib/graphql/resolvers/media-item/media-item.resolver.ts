import { RequirePermissions } from "@repo/util-plugin-sdk";
import {
  Episode,
  ItemRequest,
  MediaEntry,
  MediaItem,
  Movie,
  Season,
  Show,
  ShowLikeMediaItem,
  Stream,
  SubtitleEntry,
} from "@repo/util-plugin-sdk/dto/entities";
import { MediaItemAction } from "@repo/util-plugin-sdk/dto/enums/media-item-action.enum";
import { MediaItemState } from "@repo/util-plugin-sdk/dto/enums/media-item-state.enum";
import { MediaItemType } from "@repo/util-plugin-sdk/dto/enums/media-item-type.enum";
import { MediaItemUnion } from "@repo/util-plugin-sdk/dto/unions/media-item.union";

import chalk from "chalk";
import { camelCase } from "es-toolkit";
import { DateTime } from "luxon";
import assert from "node:assert";
import {
  Arg,
  Args,
  Authorized,
  Ctx,
  FieldResolver,
  ID,
  Int,
  Mutation,
  Query,
  Resolver,
  Root,
  Subscription,
} from "type-graphql";

import { PaginationArgs } from "#graphql/args/pagination.args.ts";
import { mediaItemActionPermissions } from "#graphql/auth/media-item-action-permissions.ts";
import { principalHasPermissions } from "#graphql/auth/principal-has-permissions.ts";
import { CoreContext } from "#graphql/decorators/core-context.ts";
import { createCursorType } from "#graphql/types/create-cursor-type.ts";
import { clearDeduplicationJob } from "#message-queue/utilities/clear-deduplication-job.ts";
import { queueRegistry } from "#message-queue/utilities/queue-registry.ts";

import { removeRequest } from "../item-request/utilities/remove-request.ts";
import { MediaItemSort } from "./enums/media-item-sort.enum.ts";
import { MediaItemExternalIdInput } from "./inputs/media-item-external-id.input.ts";
import { MediaItemBatchResult } from "./types/media-item-batch-result.type.ts";
import { resetItem } from "./utilities/reset-item.ts";
import { retryItem } from "./utilities/retry-item.ts";
import { runMediaItemBatch } from "./utilities/run-media-item-batch.ts";

import type { ApolloServerContext } from "#graphql/context.ts";
import type { UUID } from "node:crypto";
import type { CamelCase } from "type-fest";
import type { SubscribeResolverData } from "type-graphql";

const MediaItemCursor = createCursorType<MediaItem>(
  "MediaItem",
  MediaItemUnion,
);

@Authorized()
@Resolver(() => MediaItem)
export class MediaItemResolver {
  @Subscription(() => MediaItemUnion, {
    description:
      "Emits the media item for the given ID whenever its state changes.",
    topics: "MEDIA_ITEM_STATE_CHANGED",
    topicId: ({ args }: SubscribeResolverData<unknown, { id: UUID }>) =>
      args.id,
  })
  public async mediaItemStateChanged(
    @Arg("id", () => ID) _id: UUID,
    @Root() mediaItemId: UUID,
    @CoreContext() { em }: CoreContext,
  ) {
    // A subscription's context lives as long as the subscription,
    // (e.g. the entire duration a user is on a page), so a fresh fork
    // is used for each event to avoid resolving stale data from its identity map.
    return em.fork().findOneOrFail(MediaItem, mediaItemId);
  }

  @Query(() => MediaItemUnion, {
    description:
      "Fetches a media item by its ID. The returned type will be one of the specific media item types (e.g., Movie, Episode) based on the underlying data.",
  })
  public async mediaItemById(
    @CoreContext() { services }: CoreContext,
    @Arg("id", () => ID) id: UUID,
  ) {
    return services.mediaItemService.getMediaItemById(id);
  }

  @Query(() => MediaItemCursor)
  public async mediaItems(
    @Arg("search", () => String, { nullable: true })
    search: string | null,
    @Arg("type", () => [MediaItemType.enum], {
      defaultValue: ["movie", "show"],
    })
    filter: MediaItemType[],
    @Arg("state", () => [MediaItemState.enum], {
      nullable: true,
      defaultValue: [...MediaItemState.options],
    })
    state: MediaItemState[] | null,
    @Arg("includeUnrequestedItems", () => Boolean, { defaultValue: false })
    includeUnrequestedItems: boolean,
    @Arg("sort", () => MediaItemSort.enum, { defaultValue: "title" })
    sort: MediaItemSort,
    @Args(() => PaginationArgs)
    { after, before, itemsPerPage }: PaginationArgs,
    @CoreContext() { services: { mediaItemService } }: CoreContext,
  ) {
    return mediaItemService.getPaginatedMediaItems({
      filter,
      includeUnrequestedItems,
      sort,
      itemsPerPage,
      after,
      before,
      ...(state && { state }),
      ...(search && { search }),
    });
  }

  @Query(() => [ID], {
    description:
      "The IDs of every requested media item that matches, to act on all of them at once.",
  })
  public async mediaItemIds(
    @Arg("search", () => String, { nullable: true })
    search: string | null,
    @Arg("type", () => [MediaItemType.enum], {
      defaultValue: ["movie", "show"],
    })
    filter: MediaItemType[],
    @Arg("state", () => [MediaItemState.enum], { nullable: true })
    state: MediaItemState[] | null,
    @CoreContext() { services: { mediaItemService } }: CoreContext,
  ) {
    return mediaItemService.getMediaItemIds({
      filter,
      ...(state && { state }),
      ...(search && { search }),
    });
  }

  @Query(() => Int)
  public async mediaItemsCount(
    @Arg("type", () => [MediaItemType.enum], {
      defaultValue: MediaItemType.options,
    })
    filter: MediaItemType[],
    @CoreContext() { em }: CoreContext,
  ): Promise<number> {
    return em.count(MediaItem, {
      type: { $in: filter },
    });
  }

  @Query(() => [MediaItemUnion], {
    description:
      "The requested movies and shows whose files arrived most recently, newest first.",
  })
  public async recentlyAdded(
    @Arg("limit", () => Int, { defaultValue: 20 }) limit: number,
    @CoreContext() { services: { mediaItemService } }: CoreContext,
  ) {
    assert.ok(limit >= 1 && limit <= 50, "limit must be between 1 and 50");

    return mediaItemService.getRecentlyAdded(limit);
  }

  @Query(() => [MediaItemUnion], {
    description:
      "Finds the movies and shows in the library for the given external IDs (the TMDB ID for movies, the TVDB ID for shows). IDs that aren't in the library are left out.",
  })
  public async mediaItemsByExternalIds(
    @Arg("items", () => [MediaItemExternalIdInput])
    items: MediaItemExternalIdInput[],
    @CoreContext() { services: { mediaItemService } }: CoreContext,
  ) {
    assert.ok(
      items.length <= 100,
      "At most 100 items can be looked up at once",
    );

    return mediaItemService.getMediaItemsByExternalIds(items);
  }

  @RequirePermissions(mediaItemActionPermissions.reset)
  @Mutation(() => [MediaItemUnion])
  public async resetMediaItem(
    @Arg("mediaItemId", () => ID) mediaItemId: UUID,
    @CoreContext() { services: { mediaItemService } }: CoreContext,
    @Ctx() { logger }: ApolloServerContext,
  ): Promise<MediaItem[]> {
    return resetItem(mediaItemId, { logger, mediaItemService });
  }

  @RequirePermissions(mediaItemActionPermissions.reset)
  @Mutation(() => MediaItemBatchResult, {
    description: "Resets up to 50 media items, as `resetMediaItem` does one.",
  })
  public async resetMediaItems(
    @Arg("mediaItemIds", () => [ID]) mediaItemIds: UUID[],
    @CoreContext() { em, services: { mediaItemService } }: CoreContext,
    @Ctx() { logger }: ApolloServerContext,
  ): Promise<MediaItemBatchResult> {
    return runMediaItemBatch(em, mediaItemIds, async (id) =>
      resetItem(id, { logger, mediaItemService }),
    );
  }

  @RequirePermissions(mediaItemActionPermissions.retry)
  @Mutation(() => MediaItemUnion, {
    description:
      "Has Riven look again, right away, for what a media item is missing, with all its tries back. The files it has are kept.",
  })
  public async retryMediaItem(
    @Arg("mediaItemId", () => ID) mediaItemId: UUID,
    @CoreContext() { services: { mediaItemService } }: CoreContext,
    @Ctx() { logger }: ApolloServerContext,
  ): Promise<MediaItem> {
    return retryItem(mediaItemId, { logger, mediaItemService });
  }

  @RequirePermissions(mediaItemActionPermissions.retry)
  @Mutation(() => MediaItemBatchResult, {
    description: "Retries up to 50 media items, as `retryMediaItem` does one.",
  })
  public async retryMediaItems(
    @Arg("mediaItemIds", () => [ID]) mediaItemIds: UUID[],
    @CoreContext() { em, services: { mediaItemService } }: CoreContext,
    @Ctx() { logger }: ApolloServerContext,
  ): Promise<MediaItemBatchResult> {
    return runMediaItemBatch(em, mediaItemIds, async (id) =>
      retryItem(id, { logger, mediaItemService }),
    );
  }

  @RequirePermissions(mediaItemActionPermissions.delete)
  @Mutation(() => MediaItemBatchResult, {
    description:
      "Removes up to 50 movies and shows from the library, each with its request and files.",
  })
  public async removeMediaItems(
    @Arg("mediaItemIds", () => [ID]) mediaItemIds: UUID[],
    @CoreContext() coreContext: CoreContext,
    @Ctx() { logger }: ApolloServerContext,
  ): Promise<MediaItemBatchResult> {
    const { em, services } = coreContext;

    return runMediaItemBatch(em, mediaItemIds, async (id) => {
      const item = await services.mediaItemService.getMediaItemById(id);

      // A season's or an episode's request is that of its whole show
      assert.ok(
        item instanceof Movie || item instanceof Show,
        "Only a whole movie or show can be removed",
      );

      await removeRequest(
        await item.itemRequest.loadOrFail(),
        coreContext,
        logger,
      );
    });
  }

  @RequirePermissions(mediaItemActionPermissions.pause)
  @Mutation(() => MediaItemUnion)
  public pauseMediaItem(
    @Arg("mediaItemId", () => ID) mediaItemId: UUID,
    @Ctx() { logger }: ApolloServerContext,
  ) {
    logger.warn(`[PLACEHOLDER]: Pausing media item with ID: ${mediaItemId}`);

    return null;
  }

  @RequirePermissions(mediaItemActionPermissions.resume)
  @Mutation(() => MediaItemUnion, {
    description:
      "Hands a paused media item, with its paused seasons and episodes, back to Riven, which works out their states afresh and gets what's missing.",
  })
  public async resumeMediaItem(
    @Arg("mediaItemId", () => ID) mediaItemId: UUID,
    @CoreContext() { services: { mediaItemService } }: CoreContext,
    @Ctx() { logger }: ApolloServerContext,
  ): Promise<MediaItem> {
    const item = await mediaItemService.getMediaItemById(mediaItemId);

    assert.ok(item.state === "paused", `${item.fullTitle} isn't paused`);

    const resumedItem = await mediaItemService.resumeMediaItem(item.id);

    const { enqueueProcessMediaItem } =
      await import("#message-queue/flows/process-media-item/enqueue-process-media-item.ts");

    await clearDeduplicationJob(
      "process-media-item",
      `process-${item.type}-${item.id}`,
    );

    await enqueueProcessMediaItem({
      id: item.id,
      isRootItem: mediaItemService.rootItemTypes.has(item.type),
      fanOut: false,
    });

    logger.info(
      `Resumed ${chalk.bold(item.fullTitle)} and enqueued it for processing.`,
    );

    return resumedItem;
  }

  @RequirePermissions(mediaItemActionPermissions.blacklistActiveStream)
  @Mutation(() => Boolean)
  public async blacklistActiveStream(
    @Arg("mediaItemId", () => ID) mediaItemId: UUID,
    @CoreContext() {
      services: { mediaItemService, streamService },
    }: CoreContext,
    @Ctx() { logger }: ApolloServerContext,
  ) {
    const mediaItem = await mediaItemService.getMediaItemById(mediaItemId);

    assert.ok(
      mediaItem instanceof Movie || mediaItem instanceof Episode,
      "blacklistActiveStream can only be called on Movie or Episode media items",
    );

    const [mediaEntry] = await mediaItem.getMediaEntries();

    assert.ok(mediaEntry, `No media entries found for ${mediaItem.fullTitle}`);

    const { blacklistedItems, infoHash: blacklistedInfoHash } =
      await streamService.blacklistActiveStream({
        mediaItem,
        provider: mediaEntry.provider,
        plugin: mediaEntry.plugin,
      });

    logger.info(
      `Stream ${blacklistedInfoHash} for ${chalk.bold(mediaEntry.originalFilename)} has been blacklisted`,
    );

    const itemsToReprocess = await streamService.calculateItemsToReprocess(
      new Set(blacklistedItems),
    );

    const { enqueueProcessMediaItem } =
      await import("#message-queue/flows/process-media-item/enqueue-process-media-item.ts");

    for (const { id, type } of itemsToReprocess) {
      await clearDeduplicationJob(
        "process-media-item",
        `process-${type}-${id}`,
      );

      await enqueueProcessMediaItem({ id });
    }

    return true;
  }

  @FieldResolver(() => String, {
    description:
      "The primary external ID of the media item (TMDB ID for movies, TVDB ID for shows)",
  })
  public primaryExternalId(@Root() mediaItem: MediaItem) {
    if (mediaItem instanceof ShowLikeMediaItem) {
      return mediaItem.tvdbId;
    }

    if (mediaItem instanceof Movie) {
      return mediaItem.tmdbId;
    }

    throw new Error(
      `Unsupported media item type: ${mediaItem.constructor.name}`,
    );
  }

  @FieldResolver(() => Int)
  public expectedFileCount() {
    throw new Error(
      "expectedFileCount field resolver must be implemented in child resolvers",
    );
  }

  @RequirePermissions({ instance: ["manage-settings"] })
  @FieldResolver(() => Stream)
  public async streams(@Root() mediaItem: MediaItem) {
    return mediaItem.streams.loadItems();
  }

  @FieldResolver(() => Int)
  public async streamCount(@Root() mediaItem: MediaItem) {
    return mediaItem.streams.loadCount();
  }

  @RequirePermissions({ instance: ["manage-settings"] })
  @FieldResolver(() => Stream)
  public async blacklistedStreams(@Root() mediaItem: MediaItem) {
    return mediaItem.blacklistedStreams.loadItems();
  }

  @RequirePermissions({ instance: ["manage-settings"] })
  @FieldResolver(() => Stream)
  public async filesystemEntries(@Root() mediaItem: MediaItem) {
    return mediaItem.filesystemEntries.loadItems();
  }

  @FieldResolver(() => [MediaEntry])
  public async mediaEntries(@Root() mediaItem: MediaItem) {
    return mediaItem.filesystemEntries.loadItems({
      where: {
        type: "media",
      },
    });
  }

  @FieldResolver(() => Int)
  public async mediaEntryCount(@Root() mediaItem: MediaItem) {
    return mediaItem.filesystemEntries.loadCount({
      where: {
        type: "media",
      },
    });
  }

  @FieldResolver(() => Int)
  public async subtitlesCount(@Root() mediaItem: MediaItem) {
    return mediaItem.filesystemEntries.loadCount({
      where: {
        type: "subtitle",
      },
    });
  }

  @FieldResolver(() => [SubtitleEntry])
  public async subtitles(@Root() mediaItem: MediaItem) {
    return mediaItem.subtitles.loadItems();
  }

  @RequirePermissions({ instance: ["manage-settings"] })
  @FieldResolver(() => ItemRequest)
  public async itemRequest(@Root() mediaItem: MediaItem) {
    return mediaItem.itemRequest.loadOrFail();
  }

  @RequirePermissions({ instance: ["manage-settings"] })
  @FieldResolver(() => Stream)
  public async activeStream(@Root() mediaItem: MediaItem) {
    return mediaItem.activeStream?.loadOrFail();
  }

  @FieldResolver(() => Boolean)
  public hasActiveStream(@Root() mediaItem: MediaItem) {
    return mediaItem.activeStream != null;
  }

  @FieldResolver(() => Int)
  public async childItemCount(
    @Root() mediaItem: MediaItem,
    @Arg("includeSpecials", () => Boolean, { defaultValue: false })
    includeSpecials: boolean,
  ) {
    if (mediaItem instanceof Show) {
      return mediaItem.seasons.loadCount(
        includeSpecials ? {} : { where: { isSpecial: false } },
      );
    }

    if (mediaItem instanceof Season) {
      return mediaItem.episodes.loadCount(
        includeSpecials ? {} : { where: { isSpecial: false } },
      );
    }

    return 0;
  }

  @RequirePermissions({ instance: ["manage-settings"] })
  @FieldResolver(() => ID, { nullable: true })
  public async processorJobId(@Root() mediaItem: MediaItem) {
    const queue = queueRegistry.get("process-media-item");

    if (!queue) {
      return null;
    }

    const jobId = await queue.getDeduplicationJobId(
      `process-${mediaItem.type}-${mediaItem.id}`,
    );

    return jobId ?? null;
  }

  @RequirePermissions({ instance: ["manage-settings"] })
  @FieldResolver(() => Date, { nullable: true })
  public async nextScrapeAttemptAt(@Root() mediaItem: MediaItem) {
    const { flow } = await import("#message-queue/flows/producer.ts");
    const processorJobId = await this.processorJobId(mediaItem);

    if (!processorJobId) {
      return null;
    }

    const processorFlow = await flow.getFlow({
      id: processorJobId,
      queueName: "process-media-item",
    });

    const scrapeJob = processorFlow.children?.find(
      ({ job }) => job.queueName === "scrape-item",
    );

    if (!scrapeJob) {
      return null;
    }

    const baseTimestamp = DateTime.fromMillis(
      scrapeJob.job.processedOn ?? scrapeJob.job.timestamp,
    );

    return baseTimestamp.plus({ milliseconds: scrapeJob.job.delay }).toJSDate();
  }

  @FieldResolver(() => [MediaItemAction.enum], {
    description:
      "The actions that apply to the media item in its current state and that the caller may perform.",
  })
  public async availableActions(
    @Root() item: MediaItem,
    @CoreContext() { principal, services: { mediaItemService } }: CoreContext,
  ) {
    if (!item.isRequested) {
      return [];
    }

    const actions = new Set<MediaItemAction>(["reset"]);

    if (
      item.type === "show" &&
      (await item.itemRequest.loadProperty("isPartialRequest"))
    ) {
      actions.add("request_more");
    }

    if (await mediaItemService.isMissingFiles(item)) {
      actions.add("retry");
    }

    const pausableStates = MediaItemState.exclude([
      "failed",
      "completed",
      "paused",
      "unreleased",
    ]);

    if (pausableStates.safeParse(item.state).success) {
      actions.add("pause");
    }

    if (item.state === "paused") {
      actions.add("resume");
    }

    if (item.activeStream) {
      actions.add("blacklist_active_stream");
    }

    if (item.type !== "episode" && item.type !== "season") {
      actions.add("delete");
    }

    actions.add("manual_scrape");

    return [...actions].filter((action) =>
      principalHasPermissions(
        principal,
        mediaItemActionPermissions[
          camelCase(action) as CamelCase<MediaItemAction>
        ],
      ),
    );
  }
}
