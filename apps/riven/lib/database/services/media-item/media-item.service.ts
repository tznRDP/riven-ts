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

import { findPageByReleaseDate } from "./utilities/find-page-by-release-date.ts";
import { resetMediaItem } from "./utilities/reset-media-item.ts";

import type { MediaItemSort } from "./media-item-sort.ts";
import type { FilterQuery, FindOneOrFailOptions } from "@mikro-orm/core";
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

/** Which items of the library to list. */
interface MediaItemListFilter {
  search?: string;
  filter?: MediaItemType[];
  state?: MediaItemState[];
  includeUnrequestedItems?: boolean;
}

/**
 * The states in which Riven is still after an item's files, or gave up on them.
 */
const missingStates = ["failed", "indexed", "scraped"] as const satisfies [
  MediaItemState,
  ...MediaItemState[],
];

/**
 * The states in which an item can have files to play. A paused show keeps the
 * ones it has.
 */
const availableStates = new Set<MediaItemState>([
  "completed",
  "partially_completed",
  "paused",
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

  async #shouldFanOut(item: MediaItem) {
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

    // Getting the show as a whole would bring the episodes that are paused along
    if (item instanceof Show && (await this.#hasPausedEpisodes(item))) {
      return true;
    }

    return getRuntimeSettings().general.scraping.preferSeasonPacks;
  }

  async #hasPausedEpisodes(show: Show) {
    const pausedEpisodeCount = await show.episodes.loadCount({
      where: { isRequested: true, state: "paused" },
    });

    return pausedEpisodeCount > 0;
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

      if (await this.#shouldFanOut(item)) {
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

  /**
   * Finds what Riven has to work on to complete an item: the item itself while
   * it has no files, or else only what it's missing.
   */
  @CreateRequestContext()
  public async getItemsToRetry(id: UUID): Promise<MediaItem[]> {
    const item = await this.em
      .getRepository(MediaItem)
      .findOneOrFail(id, { populate: ["itemRequest"] });

    if (item.state === "partially_completed") {
      return item.getIncompleteItems();
    }

    if (item.state !== "indexed" && item.state !== "scraped") {
      return [];
    }

    return (await this.#shouldFanOut(item))
      ? await item.getIncompleteItems()
      : [item];
  }

  /**
   * Whether an item is missing files Riven could look for: it has none yet, or
   * some of its episodes that are out have none.
   */
  @EnsureRequestContext()
  public async isMissingFiles(item: MediaItem) {
    if (item.state !== "partially_completed") {
      return missingStates.some((state) => state === item.state);
    }

    const missingEpisodes = await this.em.count(Episode, {
      ...(item instanceof Season ? { season: item } : { show: item.id }),
      isRequested: true,
      isSpecial: false,
      state: { $in: [...missingStates] },
    });

    return missingEpisodes > 0;
  }

  @EnsureRequestContext()
  @Transactional()
  public async resetMediaItem(target: MediaItem) {
    const resetItems = await resetMediaItem(this.em, target);

    // Riven starts on them again, which it doesn't on what's paused
    for (const item of resetItems) {
      if (item.state === "paused") {
        item.state = "indexed";
      }
    }

    return resetItems;
  }

  /**
   * Pauses a movie or a show that was just indexed for a manual scrape, along
   * with the show's requested seasons and their episodes (see
   * {@link pauseMediaItem}).
   */
  @EnsureRequestContext()
  @Transactional()
  public async pauseIndexedItem(id: UUID) {
    const item = await this.em.getRepository(MediaItem).findOneOrFail(id);

    if (!(item instanceof Movie || item instanceof Show)) {
      throw new TypeError(`${item.fullTitle} isn't a movie or a show`);
    }

    await this.#pause(item);

    return item;
  }

  /**
   * Pauses an item, and what's requested under it, so Riven leaves them alone
   * until they're resumed or a release is picked for them by hand. What has
   * its files already stays as it is.
   *
   * @returns The items that were paused, the item itself first
   */
  @EnsureRequestContext()
  @Transactional()
  public async pauseMediaItem(id: UUID) {
    return this.#pause(
      await this.em.getRepository(MediaItem).findOneOrFail(id),
    );
  }

  async #pause(item: MediaItem) {
    const itemTree = await this.#getItemTree(item);
    const itemsToPause = itemTree.filter(
      ({ isRequested, state, type }) =>
        isRequested &&
        state !== "completed" &&
        state !== "paused" &&
        // An episode that isn't out stays unreleased, and comes out paused
        !(type === "episode" && state === "unreleased"),
    );

    for (const itemToPause of itemsToPause) {
      itemToPause.state = "paused";
    }

    await this.em.flush();

    return itemsToPause;
  }

  /** An item with everything under it: seasons and episodes, or episodes. */
  async #getItemTree(item: MediaItem) {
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

    return items;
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
    const itemsToResume = await this.#getItemTree(item);

    if (item instanceof Season) {
      const unreleasedEpisodes = await item.getUnreleasedEpisodes();

      // Riven gets nothing new for a paused show, so one with a season that
      // goes on can't stay paused as a whole. What else is paused in it does
      if (unreleasedEpisodes.length > 0) {
        itemsToResume.push(await item.getShow());
      }
    }

    for (const itemToResume of itemsToResume) {
      // Riven works out the state again, from the item's files and releases
      if (itemToResume.state === "paused") {
        itemToResume.state = "indexed";
      }
    }

    await this.em.flush();

    return item;
  }

  /**
   * Gives an item all its tries back, along with its seasons and episodes, and
   * takes back that Riven gave up on any of them. The files and releases they
   * have are kept.
   *
   * @returns The item, followed by everything under it
   */
  @EnsureRequestContext()
  @Transactional()
  public async renewTries(id: UUID) {
    const item = await this.em.getRepository(MediaItem).findOneOrFail(id);
    const items = await this.#getItemTree(item);

    for (const itemToRetry of items) {
      if (itemToRetry.state === "completed") {
        continue;
      }

      itemToRetry.failedScrapeAttempts = 0;

      // Riven works out the state again, from the item's files and releases
      if (itemToRetry.state === "failed") {
        itemToRetry.state = "indexed";
      }
    }

    const itemRequest = await item.itemRequest.loadOrFail();

    // Riven never looks up a failed request again, so a show would get no new episodes
    if (itemRequest.state === "failed") {
      itemRequest.state = "requested";
    }

    await this.em.flush();

    return items;
  }

  #createListWhere({
    search,
    filter = ["movie", "show"],
    state,
    includeUnrequestedItems = false,
  }: MediaItemListFilter) {
    return {
      type: { $in: filter },
      isRequested: {
        $in: [true, !includeUnrequestedItems],
      },
      ...(state ? { state: { $in: state } } : {}),
      ...(search && { fullTitle: { $ilike: `%${search}%` } }),
    } satisfies FilterQuery<MediaItem>;
  }

  /** The IDs of every item on the list, whatever page it's on. */
  @EnsureRequestContext()
  public async getMediaItemIds(listFilter: MediaItemListFilter = {}) {
    const items = await this.em.find(
      MediaItem,
      this.#createListWhere(listFilter),
      // These hold nothing but an ID, so nothing else should come across them
      { fields: ["id"], disableIdentityMap: true },
    );

    return items.map(({ id }) => id);
  }

  @EnsureRequestContext()
  public async getPaginatedMediaItems({
    sort = "title",
    before = null,
    after = null,
    itemsPerPage = 25,
    ...listFilter
  }: MediaItemListFilter & {
    sort?: MediaItemSort;
    before?: string | null;
    after?: string | null;
    itemsPerPage?: number;
  } = {}) {
    if (before && after) {
      throw new Error(
        "Cannot specify both 'before' and 'after' cursors for pagination.",
      );
    }

    const where = this.#createListWhere(listFilter);

    if (sort === "release_date") {
      return findPageByReleaseDate(this.em, where, {
        before,
        after,
        itemsPerPage,
      });
    }

    return this.em.findByCursor(MediaItem, {
      where,
      // Cursors need a unique sort key, otherwise items that sort the same are skipped across a page boundary
      orderBy:
        sort === "recently_added"
          ? [{ createdAt: "DESC" }, { id: "ASC" }]
          : [{ fullTitle: "ASC" }, { state: "ASC" }, { id: "ASC" }],
      ...(before ? { before, last: itemsPerPage } : {}),
      ...(after ? { after, first: itemsPerPage } : {}),
      ...(before == null && after == null ? { first: itemsPerPage } : {}),
    });
  }
}
