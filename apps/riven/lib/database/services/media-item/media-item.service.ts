import {
  Episode,
  MediaEntry,
  MediaItem,
  Movie,
  Season,
  Show,
} from "@repo/util-plugin-sdk/dto/entities";

import {
  CreateRequestContext,
  EnsureRequestContext,
  Transactional,
} from "@mikro-orm/decorators/legacy";

import { services } from "#database/database.ts";
import { BaseService } from "#database/services/core/base-service.ts";
import { getRuntimeSettings } from "#utilities/runtime-settings.ts";

import { resetMediaItem } from "./utilities/reset-media-item.ts";

import type { FindOneOrFailOptions } from "@mikro-orm/core";
import type { MediaItemState } from "@repo/util-plugin-sdk/dto/enums/media-item-state.enum";
import type { MediaItemType } from "@repo/util-plugin-sdk/dto/enums/media-item-type.enum";
import type { TopLevelMediaItemType } from "@repo/util-plugin-sdk/dto/enums/top-level-media-item-type.enum";
import type { UUID } from "node:crypto";

interface EpisodePosition {
  seasonNumber: number;
  episodeNumber: number;
}

interface ExternalId {
  id: string;
  type: TopLevelMediaItemType;
}

/**
 * The states in which an item has files to play.
 */
const availableStates = new Set<MediaItemState>([
  "completed",
  "partially_completed",
]);

export class MediaItemService extends BaseService {
  public get rootItemTypes() {
    return new Set<MediaItemType>([
      "movie",
      getRuntimeSettings().general.scraping.preferSeasonPacks
        ? "season"
        : "show",
    ]);
  }

  #shouldFanOut(item: MediaItem) {
    if (item instanceof Movie || item instanceof Episode) {
      // No fan-out necessary for movies or individual episodes,
      // as they are the leaf nodes in the media item hierarchy
      return false;
    }

    if (item instanceof Season) {
      return item.state === "partially_completed";
    }

    const isPartialRequest = item.itemRequest.getProperty("isPartialRequest");

    if (isPartialRequest) {
      return true;
    }

    const isOngoingShow = item.itemRequest.getProperty("state") === "ongoing";

    if (isOngoingShow) {
      return true;
    }

    return getRuntimeSettings().general.scraping.preferSeasonPacks;
  }

  @EnsureRequestContext()
  public async getMediaItemById<
    Hint extends string = never,
    Fields extends string = never,
    Excludes extends string = never,
  >(
    id: UUID,
    options?: FindOneOrFailOptions<MediaItem, Hint, Fields, Excludes>,
  ) {
    return this.em.getRepository(MediaItem).findOneOrFail(id, options);
  }

  /**
   * Finds a root media item by the external ID Riven uses to request it:
   * the TMDB ID for movies, and the TVDB ID for shows.
   */
  @EnsureRequestContext()
  public async getMediaItemByExternalId(
    externalId: string,
    type: TopLevelMediaItemType,
  ) {
    switch (type) {
      case "movie": {
        return this.em.getRepository(Movie).findOne({ tmdbId: externalId });
      }
      case "show": {
        return this.em.getRepository(Show).findOne({ tvdbId: externalId });
      }
    }
  }

  /**
   * Finds the root media items for many external IDs at once, e.g. for a row
   * of posters. IDs that aren't in the library are left out.
   */
  @EnsureRequestContext()
  public async getMediaItemsByExternalIds(externalIds: ExternalId[]) {
    const idsOfType = (type: TopLevelMediaItemType) =>
      externalIds.filter((item) => item.type === type).map(({ id }) => id);

    const tmdbIds = idsOfType("movie");
    const tvdbIds = idsOfType("show");

    const [movies, shows] = await Promise.all([
      tmdbIds.length > 0
        ? this.em.getRepository(Movie).find({ tmdbId: { $in: tmdbIds } })
        : [],
      tvdbIds.length > 0
        ? this.em.getRepository(Show).find({ tvdbId: { $in: tvdbIds } })
        : [],
    ]);

    return [...movies, ...shows];
  }

  /**
   * The requested movies and shows whose files arrived most recently, newest
   * first. A show counts from its newest episode file, so a new episode brings
   * it back to the front.
   */
  @EnsureRequestContext()
  public async getRecentlyAdded(limit: number) {
    const items = new Map<UUID, Movie | Show>();

    // A season pack adds a file per episode, so one page can hold few titles
    const pageSize = 100;
    // Stops a library of a few huge shows from being read end to end
    const maxEntries = 2000;

    for (
      let offset = 0;
      items.size < limit && offset < maxEntries;
      offset += pageSize
    ) {
      const entries = await this.em.find(
        MediaEntry,
        {},
        {
          orderBy: { createdAt: "desc" },
          limit: pageSize,
          offset,
          populate: ["mediaItem"],
        },
      );

      for (const entry of entries) {
        const mediaItem = entry.mediaItem.getEntity();
        const item =
          mediaItem instanceof Episode
            ? await mediaItem.show.loadOrFail()
            : mediaItem;

        if (
          items.size < limit &&
          item.isRequested &&
          availableStates.has(item.state)
        ) {
          items.set(item.id, item);
        }
      }

      if (entries.length < pageSize) {
        break;
      }
    }

    return [...items.values()];
  }

  @EnsureRequestContext()
  public async getSeasonByShowTvdbId(showTvdbId: string, seasonNumber: number) {
    return this.em.getRepository(Season).findOne({
      tvdbId: showTvdbId,
      number: seasonNumber,
    });
  }

  /**
   * The episodes a manual scrape of an item can give files to: an episode
   * itself, a season's episodes, or the episodes of a show's requested
   * seasons. Each comes with its season, in order.
   *
   * @throws {TypeError} If the item is a movie
   */
  @EnsureRequestContext()
  public async getManualScrapeEpisodes(id: UUID) {
    const item = await this.em.getRepository(MediaItem).findOneOrFail(id);
    const repository = this.em.getRepository(Episode);
    const options = {
      populate: ["season"],
      orderBy: { season: { number: "asc" }, number: "asc" },
    } as const;

    if (item instanceof Episode) {
      return repository.find({ id: item.id }, options);
    }

    if (item instanceof Season) {
      return repository.find({ season: item }, options);
    }

    if (item instanceof Show) {
      return repository.find(
        { show: item, season: { isRequested: true } },
        options,
      );
    }

    throw new TypeError(`${item.fullTitle} has no episodes`);
  }

  @EnsureRequestContext()
  public async getEpisodeByShowTvdbId(
    showTvdbId: string,
    { seasonNumber, episodeNumber }: EpisodePosition,
  ) {
    return this.em.getRepository(Episode).findOne({
      tvdbId: showTvdbId,
      number: episodeNumber,
      season: { number: seasonNumber },
    });
  }

  @CreateRequestContext()
  public async getItemsToProcess(id: UUID) {
    try {
      const item = await this.em
        .getRepository(MediaItem)
        .findOneOrFail(id, { populate: ["itemRequest"] });

      // Riven leaves failed and paused items alone
      if (item.state === "failed" || item.state === "paused") {
        return [];
      }

      if (this.#shouldFanOut(item)) {
        return await services.downloaderService.getFanOutDownloadItems(id);
      }

      return [item];
    } catch (error) {
      const { logger } = await import("#utilities/logger/logger.ts");

      logger.error("Unable to determine media items to process", {
        err: error,
      });

      return [];
    }
  }

  @EnsureRequestContext()
  @Transactional()
  public async resetMediaItem(target: MediaItem) {
    return resetMediaItem(this.em, target);
  }

  /**
   * Pauses a movie or a show that was just indexed for a manual scrape, along
   * with the show's requested seasons and their episodes, so Riven leaves
   * them alone until they're resumed or a release is picked for them by hand.
   * Only items Riven has yet to work on, indexed or unreleased, are paused.
   */
  @EnsureRequestContext()
  @Transactional()
  public async pauseIndexedItem(id: UUID) {
    const item = await this.em.getRepository(MediaItem).findOneOrFail(id);

    if (!(item instanceof Movie || item instanceof Show)) {
      throw new TypeError(`${item.fullTitle} isn't a movie or a show`);
    }

    const pausableStates = new Set<MediaItemState>(["indexed", "unreleased"]);
    const items: MediaItem[] = [item];

    if (item instanceof Show) {
      const seasons = await this.em
        .getRepository(Season)
        .find({ show: item, isRequested: true }, { populate: ["episodes"] });

      for (const season of seasons) {
        items.push(season, ...season.episodes.getItems());
      }
    }

    for (const itemToPause of items) {
      if (pausableStates.has(itemToPause.state)) {
        itemToPause.state = "paused";
      }
    }

    await this.em.flush();

    return item;
  }

  /**
   * Hands a paused item, and its paused seasons and episodes, back to Riven:
   * their states are worked out afresh, as if they had never been paused.
   *
   * @returns The resumed item
   */
  @EnsureRequestContext()
  @Transactional()
  public async resumeMediaItem(id: UUID) {
    const item = await this.em.getRepository(MediaItem).findOneOrFail(id);
    const items: MediaItem[] = [item];

    if (item instanceof Show) {
      const seasons = await item.seasons.loadItems({ populate: ["episodes"] });

      for (const season of seasons) {
        items.push(season, ...season.episodes.getItems());
      }
    }

    if (item instanceof Season) {
      items.push(...(await item.episodes.loadItems()));
    }

    for (const itemToResume of items) {
      // Riven works out the state again, from the item's files and releases
      if (itemToResume.state === "paused") {
        itemToResume.state = "indexed";
      }
    }

    await this.em.flush();

    return item;
  }

  @EnsureRequestContext()
  public async getPaginatedMediaItems({
    search,
    filter = ["movie", "show"],
    state,
    includeUnrequestedItems = false,
    before,
    after,
    itemsPerPage = 25,
  }: {
    search?: string;
    filter?: MediaItemType[];
    state?: MediaItemState[];
    includeUnrequestedItems?: boolean;
    before?: string | null;
    after?: string | null;
    itemsPerPage?: number;
  } = {}) {
    if (before && after) {
      throw new Error(
        "Cannot specify both 'before' and 'after' cursors for pagination.",
      );
    }

    return this.em.findByCursor(MediaItem, {
      where: {
        type: { $in: filter },
        isRequested: {
          $in: [true, !includeUnrequestedItems],
        },
        ...(state ? { state: { $in: state } } : {}),
        ...(search && { fullTitle: { $ilike: `%${search}%` } }),
      },
      // Cursors need a unique sort key, otherwise items sharing a title and state are skipped across a page boundary
      orderBy: [{ fullTitle: "ASC" }, { state: "ASC" }, { id: "ASC" }],
      ...(before ? { before, last: itemsPerPage } : {}),
      ...(after ? { after, first: itemsPerPage } : {}),
      ...(before == null && after == null ? { first: itemsPerPage } : {}),
    });
  }
}
