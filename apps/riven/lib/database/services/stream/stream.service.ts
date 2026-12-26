import {
  BlacklistedStream,
  MediaEntry,
} from "@repo/util-plugin-sdk/dto/entities";

import {
  CreateRequestContext,
  EnsureRequestContext,
  Transactional,
} from "@mikro-orm/decorators/legacy";
import assert from "node:assert";

import { BaseService } from "#database/services/core/base-service.ts";
import { logger } from "#utilities/logger/logger.ts";
import { redisCache } from "#utilities/redis-cache.ts";

import { blacklistStream } from "./utilities/blacklist-stream.ts";
import { calculateItemsToReprocess } from "./utilities/calculate-items-to-reprocess.ts";
import { findCommonBlacklistItems } from "./utilities/find-common-blacklist-items.ts";
import { isFatalStatusCode } from "./utilities/is-fatal-status-code.ts";
import { isRefreshableStatusCode } from "./utilities/is-refreshable-status-code.ts";
import {
  saveReleaseReplacementNote,
  settleReleaseReplacements,
} from "./utilities/release-replacements.ts";

import type { ReleaseReplacementNote } from "./utilities/release-replacements.ts";
import type { FilterObject } from "@mikro-orm/core";
import type { MediaItem } from "@repo/util-plugin-sdk/dto/entities";
import type { UUID } from "node:crypto";

export class StreamService extends BaseService {
  public isFatalStatusCode(statusCode: number) {
    return isFatalStatusCode(statusCode);
  }

  public isRefreshableStatusCode(statusCode: number) {
    return isRefreshableStatusCode(statusCode);
  }

  public async saveStreamLink(entryId: UUID, streamUrl: string, ttl: number) {
    await redisCache.set(`stream-link:${entryId}`, streamUrl, { ttl });
  }

  public async getStreamLink(entryId: UUID) {
    return redisCache.get(`stream-link:${entryId}`);
  }

  public async clearStreamLink(entryId: UUID) {
    await redisCache.delete(`stream-link:${entryId}`);
  }

  @CreateRequestContext()
  public async saveStreamPermalink(entryId: UUID, streamUrl: string) {
    return this.em
      .getRepository(MediaEntry)
      .saveStreamPermalink(entryId, streamUrl);
  }

  @CreateRequestContext()
  public async clearStreamPermalink(entryId: UUID) {
    return this.em.getRepository(MediaEntry).clearStreamPermalink(entryId);
  }

  @EnsureRequestContext()
  @Transactional()
  public async blacklistStreamByInfoHash(
    mediaItemId: UUID,
    infoHash: string,
    plugin: string,
    provider: string | null,
  ) {
    return blacklistStream(this.em, mediaItemId, infoHash, plugin, provider);
  }

  @EnsureRequestContext()
  @Transactional()
  public async blacklistActiveStream({
    mediaItem,
    provider,
    plugin,
  }: {
    mediaItem: MediaItem;
    provider: string | null;
    plugin: string;
  }) {
    const activeStream = await mediaItem.activeStream?.loadOrFail();

    assert.ok(
      activeStream,
      `${mediaItem.fullTitle} does not have an active stream to blacklist`,
    );

    const result = await this.blacklistStreamByInfoHash(
      mediaItem.id,
      activeStream.infoHash,
      plugin,
      provider,
    );

    for (const item of result.blacklistedItems) {
      item.reset();
    }

    return result;
  }

  /**
   * Gets a media item, and every item using its release through the same
   * downloader, ready for Riven to pick another release, without blacklisting
   * this one: for a release its debrid service no longer has cached, which can
   * change. The download step only takes cached releases, so it won't come
   * back unless it's cached again.
   *
   * @returns The items reset, and the release they used
   */
  @EnsureRequestContext()
  @Transactional()
  public async resetItemsUsingActiveStream({
    mediaItem,
    provider,
    plugin,
  }: {
    mediaItem: MediaItem;
    provider: string | null;
    plugin: string;
  }) {
    const activeStream = await mediaItem.activeStream?.loadOrFail();

    assert.ok(
      activeStream,
      `${mediaItem.fullTitle} does not have an active stream to replace`,
    );

    const items = await findCommonBlacklistItems(
      this.em,
      mediaItem.id,
      activeStream.infoHash,
      plugin,
      provider,
    );

    for (const item of items) {
      item.reset();
    }

    return { items, stream: activeStream };
  }

  public async noteReleaseReplacement(
    itemId: UUID,
    note: ReleaseReplacementNote,
  ) {
    await saveReleaseReplacementNote(itemId, note);
  }

  /**
   * Logs what replaced a release Riven was getting another one for, once a
   * download for the item, or its season or show, is done.
   *
   * @param infoHash The release picked, or `null` when Riven found none to use
   */
  @CreateRequestContext()
  public async settleReleaseReplacements(
    itemId: UUID,
    infoHash: string | null,
  ) {
    try {
      await settleReleaseReplacements(this.em, itemId, infoHash);
    } catch (error) {
      // Only a log line depends on it, never the download
      logger.debug(
        `Couldn't check whether a release was being replaced for ${itemId}: ${String(error)}`,
      );
    }
  }

  public async calculateItemsToReprocess(mediaItems: Set<MediaItem>) {
    return calculateItemsToReprocess(mediaItems);
  }

  @CreateRequestContext()
  public async isStreamBlacklisted(query: FilterObject<BlacklistedStream>) {
    const count = await this.em.count(BlacklistedStream, query);

    return count > 0;
  }
}
