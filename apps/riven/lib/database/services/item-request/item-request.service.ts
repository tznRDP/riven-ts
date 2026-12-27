import { ItemRequest } from "@repo/util-plugin-sdk/dto/entities";

import {
  CreateRequestContext,
  EnsureRequestContext,
  Transactional,
} from "@mikro-orm/decorators/legacy";
import assert from "node:assert";

import { BaseService } from "#database/services/core/base-service.ts";

import { persistRequestedMovie } from "./utilities/persist-requested-movie.ts";
import { persistRequestedShow } from "./utilities/persist-requested-show.ts";

import type { Ref } from "@mikro-orm/core";
import type { ItemRequestState } from "@repo/util-plugin-sdk/dto/enums/item-request-state.enum";
import type { MediaItemType } from "@repo/util-plugin-sdk/dto/enums/media-item-type.enum";
import type { ContentServiceRequestedResponse } from "@repo/util-plugin-sdk/schemas/events/content-service-requested.event";
import type { ExternalIds } from "@repo/util-plugin-sdk/schemas/external-ids.type";
import type { UUID } from "node:crypto";

function getRequestedMediaItemType(
  { type }: ItemRequest,
  seasonNumber: number | null | undefined,
  episodeNumber: number | null | undefined,
): MediaItemType {
  if (seasonNumber == null) {
    return type;
  }

  return episodeNumber == null ? "season" : "episode";
}

export class ItemRequestService extends BaseService {
  @CreateRequestContext()
  @Transactional()
  public async requestMovie(
    item: ContentServiceRequestedResponse["movies"][number],
    /** Paused for a manual scrape: Riven indexes the movie, and leaves it at that */
    state: Extract<ItemRequestState, "requested" | "paused"> = "requested",
  ) {
    const { logger } = await import("#utilities/logger/logger.ts");

    const externalIds = [
      item.imdbId ? `IMDB: ${item.imdbId}` : null,
      item.tmdbId ? `TMDB: ${item.tmdbId}` : null,
    ].filter(Boolean);

    logger.silly(`Processing requested movie: ${externalIds.join(", ")}`);

    return persistRequestedMovie(this.em, item, state);
  }

  @CreateRequestContext()
  @Transactional()
  public async requestShow(
    item: ContentServiceRequestedResponse["shows"][number],
    /** Paused for a manual scrape: Riven indexes the show, and leaves it at that */
    state: Extract<ItemRequestState, "requested" | "paused"> = "requested",
  ) {
    const { logger } = await import("#utilities/logger/logger.ts");

    const externalIds = [
      item.imdbId ? `IMDB: ${item.imdbId}` : null,
      item.tvdbId ? `TVDB: ${item.tvdbId}` : null,
    ].filter(Boolean);

    logger.silly(`Processing requested show: ${externalIds.join(", ")}`);

    return persistRequestedShow(this.em, item, state);
  }

  @EnsureRequestContext()
  public async getItemRequestById(id: UUID) {
    return this.em.findOneOrFail(ItemRequest, id);
  }

  /**
   * The media item a request covers: its movie or show, or one of the show's
   * seasons or episodes.
   *
   * @throws If the request hasn't been indexed, or doesn't cover the season or the episode
   */
  @EnsureRequestContext()
  public async getRequestedMediaItem(
    id: UUID,
    {
      seasonNumber,
      episodeNumber,
    }: {
      seasonNumber?: number | null | undefined;
      episodeNumber?: number | null | undefined;
    },
  ) {
    const itemRequest = await this.getItemRequestById(id);
    const mediaItem = await itemRequest.mediaItem(
      getRequestedMediaItemType(itemRequest, seasonNumber, episodeNumber),
      seasonNumber ?? undefined,
      episodeNumber ?? undefined,
    );

    assert.ok(
      mediaItem,
      `Nothing was indexed for ${itemRequest.externalIdsLabel.join(" | ")}`,
    );

    return mediaItem;
  }

  @EnsureRequestContext()
  public async getItemRequestByExternalIds({
    tmdbId,
    imdbId,
    tvdbId,
  }: ExternalIds) {
    if (!tmdbId && !imdbId && !tvdbId) {
      throw new Error("At least one external ID must be provided");
    }

    return this.em.findOne(ItemRequest, {
      ...(tmdbId && { tmdbId }),
      ...(imdbId && { imdbId }),
      ...(tvdbId && { tvdbId }),
    });
  }

  /**
   * Marks an item request as failed when it couldn't be indexed.
   *
   * If it has been indexed before, it keeps its state: its media item is still there, just without the latest data.
   */
  @CreateRequestContext()
  public async markAsFailed(id: UUID) {
    const itemRequest = await this.getItemRequestById(id);

    if ((await itemRequest.mediaItems.loadCount()) > 0) {
      return itemRequest;
    }

    this.em.persist(itemRequest);
    this.em.assign(itemRequest, {
      state: "failed",
    });

    await this.em.flush();

    return itemRequest;
  }

  @EnsureRequestContext()
  @Transactional()
  public async removeItemRequest(target: ItemRequest | Ref<ItemRequest>) {
    this.em.remove(target);

    return Promise.resolve();
  }
}
