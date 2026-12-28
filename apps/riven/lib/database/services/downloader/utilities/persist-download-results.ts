import {
  Episode,
  MediaEntry,
  MediaItem,
  Movie,
  Season,
  Show,
} from "@repo/util-plugin-sdk/dto/entities";
import { MediaItemState } from "@repo/util-plugin-sdk/dto/enums/media-item-state.enum";
import { MediaItemDownloadError } from "@repo/util-plugin-sdk/schemas/events/media-item.download.error.event";
import { MediaItemDownloadErrorIncorrectState } from "@repo/util-plugin-sdk/schemas/events/media-item.download.incorrect-state.event";

import { NotFoundError, ref } from "@mikro-orm/core";
import { validateOrReject } from "class-validator";
import assert from "node:assert";

import { getValidationErrorMessage } from "#database/services/core/utilities/get-validation-error-message.ts";

import type { ValidTorrent } from "#message-queue/flows/process-media-item/steps/download/steps/find-valid-torrent/find-valid-torrent.schema.ts";
import type { EntityManager } from "@mikro-orm/core";
import type { UUID } from "node:crypto";

/**
 * Lets a release picked by hand complete an item that failed or was paused,
 * along with the episodes it covers and their seasons, as an item's state is
 * only worked out afresh when it isn't one of those.
 *
 * The cleared states are written to the database straight away, and read
 * back. Saved in a flush, they'd be lost: working out the season's state
 * during that flush loads its episodes from the database, which still has
 * them paused, so the season is paused again, and stays so.
 */
async function clearFixedStates(
  em: EntityManager,
  item: MediaItem,
  torrent: ValidTorrent,
) {
  const items = [item];

  if (item instanceof Show || item instanceof Season) {
    const episodes = await em
      .getRepository(Episode)
      .find(
        { id: { $in: torrent.files.map((file) => file.matchedMediaItemId) } },
        { populate: ["season"] },
      );

    items.push(
      ...episodes,
      ...episodes.map((episode) => episode.season.getEntity()),
    );
  }

  const ids = [...new Set(items.map(({ id }) => id))];

  await em.nativeUpdate(
    MediaItem,
    { id: { $in: ids } },
    { failedScrapeAttempts: 0 },
  );
  await em.nativeUpdate(
    MediaItem,
    { id: { $in: ids }, state: { $in: ["failed", "paused"] } },
    { state: "indexed" },
  );
  await em.find(MediaItem, { id: { $in: ids } }, { refresh: true });
}

export async function persistDownloadResults(
  em: EntityManager,
  id: UUID,
  torrent: ValidTorrent,
  processedBy: string,
  /**
   * Whether the release was picked by hand. It's saved whatever state the
   * item is in, and its files replace those of the item, or of the episodes
   * it covers.
   */
  isManualScrape = false,
) {
  const existingItem = await em.getRepository(MediaItem).findOne(
    {
      streams: {
        infoHash: torrent.infoHash,
      },
      id,
    },
    {
      populate: ["streams.infoHash", "filesystemEntries:ref"],
    },
  );

  assert.ok(
    existingItem,
    new NotFoundError(
      `No media item found with ID ${id} and stream info hash ${torrent.infoHash}`,
    ),
  );

  const processableMediaItemStates = MediaItemState.extract([
    "scraped",
    "partially_completed",
  ]);

  assert.ok(
    isManualScrape ||
      processableMediaItemStates.safeParse(existingItem.state).success,
    new MediaItemDownloadErrorIncorrectState({
      item: existingItem,
    }),
  );

  try {
    const matchedStream = existingItem.streams.find(
      ({ infoHash }) => infoHash === torrent.infoHash,
    );

    assert.ok(
      matchedStream,
      new NotFoundError(
        `Media item with ID ${id} does not have a stream matching the torrent's info hash ${torrent.infoHash}`,
      ),
    );

    if (isManualScrape) {
      await clearFixedStates(em, existingItem, torrent);
    }

    existingItem.activeStream = ref(matchedStream);

    if (existingItem instanceof Show) {
      for (const season of await existingItem.seasons.load()) {
        season.activeStream = ref(matchedStream);
      }
    }

    if (existingItem instanceof Movie || existingItem instanceof Episode) {
      const [file] = torrent.files;

      assert.ok(file?.link, "Download URL is missing for the matched file");

      if (isManualScrape) {
        existingItem.filesystemEntries.removeAll();
      }

      existingItem.filesystemEntries.add(
        em.create(MediaEntry, {
          fileSize: file.size,
          originalFilename: file.name,
          mediaItem: ref(existingItem),
          provider: torrent.provider,
          providerDownloadId: torrent.torrentId,
          downloadUrl: file.link,
          plugin: processedBy,
        }),
      );
    }

    if (existingItem instanceof Show || existingItem instanceof Season) {
      const episodes = await em.getRepository(Episode).find({
        id: {
          $in: torrent.files.map((file) => file.matchedMediaItemId),
        },
      });

      const episodeMap = new Map<string, Episode>(
        episodes.map((episode) => [episode.id, episode]),
      );

      const processableItemStates = MediaItemState.exclude([
        "completed",
        "downloaded",
        "paused",
      ]);

      for (const file of torrent.files) {
        assert.ok(file.link, "Download URL is missing for the matched file");

        const episode = episodeMap.get(file.matchedMediaItemId);

        assert.ok(
          episode,
          new NotFoundError(
            `File ${file.name} does not correspond to a valid episode`,
          ),
        );

        if (isManualScrape) {
          await episode.filesystemEntries.loadItems();

          episode.filesystemEntries.removeAll();
        } else if (!processableItemStates.safeParse(episode.state).success) {
          const { logger } = await import("#utilities/logger/logger.ts");

          logger.debug(
            `Skipping media entry creation for ${episode.fullTitle} due to "${episode.state}" state`,
          );

          continue;
        }

        episode.activeStream = ref(matchedStream);

        episode.filesystemEntries.add(
          em.create(MediaEntry, {
            fileSize: file.size,
            originalFilename: file.name,
            mediaItem: ref(episode),
            provider: torrent.provider,
            providerDownloadId: torrent.torrentId,
            downloadUrl: file.link,
            plugin: processedBy,
          }),
        );
      }
    }

    await validateOrReject(existingItem);

    return existingItem;
  } catch (error) {
    throw new MediaItemDownloadError({
      item: existingItem,
      error: getValidationErrorMessage(error),
    });
  }
}
