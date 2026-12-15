import {
  BlacklistedStream,
  MediaEntry,
  MediaItem,
  Stream,
} from "@repo/util-plugin-sdk/dto/entities";
import { parse } from "@repo/util-rank-torrent-name";

import {
  CreateRequestContext,
  EnsureRequestContext,
  Transactional,
} from "@mikro-orm/decorators/legacy";
import assert from "node:assert";

import { BaseService } from "#database/services/core/base-service.ts";
import { redisCache } from "#utilities/redis-cache.ts";

import { blacklistStream } from "./utilities/blacklist-stream.ts";
import { calculateItemsToReprocess } from "./utilities/calculate-items-to-reprocess.ts";
import { isFatalStatusCode } from "./utilities/is-fatal-status-code.ts";
import { isRefreshableStatusCode } from "./utilities/is-refreshable-status-code.ts";

import type { MagnetLink } from "./utilities/parse-magnet-link.ts";
import type { FilterObject } from "@mikro-orm/core";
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

  public async calculateItemsToReprocess(mediaItems: Set<MediaItem>) {
    return calculateItemsToReprocess(mediaItems);
  }

  @CreateRequestContext()
  public async isStreamBlacklisted(query: FilterObject<BlacklistedStream>) {
    const count = await this.em.count(BlacklistedStream, query);

    return count > 0;
  }

  /**
   * The releases Riven has for a media item: the ones scraped for it and the
   * ones blacklisted for it, which a blacklisting removes from the scraped
   * ones. Also which of them it uses now.
   */
  @EnsureRequestContext()
  public async getMediaItemReleases(mediaItemId: UUID) {
    const mediaItem = await this.em
      .getRepository(MediaItem)
      .findOneOrFail(mediaItemId);
    const scraped = await mediaItem.streams.loadItems();
    const blacklisted = await mediaItem.blacklistedStreams.loadItems({
      populate: ["stream"],
    });
    const activeStream = await mediaItem.activeStream?.load();
    const streams = new Map<string, Stream>();

    for (const stream of [
      ...scraped,
      ...blacklisted.map((entry) => entry.stream),
    ]) {
      streams.set(stream.infoHash, stream);
    }

    return {
      mediaItem,
      streams: [...streams.values()],
      blacklistedInfoHashes: new Set(
        blacklisted.map((entry) => entry.stream.infoHash),
      ),
      activeInfoHash: activeStream?.infoHash ?? null,
    };
  }

  /**
   * Adds a release from a magnet link to a media item's releases. A release
   * Riven doesn't know yet is named after the link, or its info hash.
   */
  @EnsureRequestContext()
  @Transactional()
  public async addMediaItemRelease(
    mediaItemId: UUID,
    { infoHash, name }: MagnetLink,
  ) {
    const mediaItem = await this.em
      .getRepository(MediaItem)
      .findOneOrFail(mediaItemId);
    const stream =
      (await this.em.getRepository(Stream).findOne({ infoHash })) ??
      this.em.create(Stream, {
        infoHash,
        parsedData: parse(name ?? infoHash),
      });

    mediaItem.streams.add(stream);

    return stream;
  }

  /**
   * Gets a release ready to be downloaded for a media item by hand: it's added
   * to the item's releases, and taken off the blacklist.
   *
   * @throws If Riven doesn't know the release
   */
  @EnsureRequestContext()
  @Transactional()
  public async prepareManualScrape(mediaItemId: UUID, infoHash: string) {
    const mediaItem = await this.em
      .getRepository(MediaItem)
      .findOneOrFail(mediaItemId);
    const stream = await this.em.getRepository(Stream).findOne({ infoHash });

    assert.ok(
      stream,
      `Riven doesn't know the release ${infoHash}; add it from its magnet link instead`,
    );

    await this.unblacklistStream(infoHash);

    mediaItem.streams.add(stream);

    return stream;
  }

  /**
   * Takes a release off the blacklist, for every item, downloader and
   * provider it was blacklisted for, as a blacklisting spreads to every item
   * that uses the release.
   *
   * @returns How many blacklist entries were removed
   */
  @EnsureRequestContext()
  @Transactional()
  public async unblacklistStream(infoHash: string) {
    return this.em.nativeDelete(BlacklistedStream, { stream: infoHash });
  }
}
