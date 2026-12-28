import { MediaEntry } from "@repo/util-plugin-sdk/dto/entities";

import { logger } from "#utilities/logger/logger.ts";
import { redisCache } from "#utilities/redis-cache.ts";
import { getVfsPath } from "#vfs/utilities/get-vfs-path.ts";

import type { EntityManager } from "@mikro-orm/core";
import type { ReplacedFile } from "@repo/util-plugin-sdk/schemas/events/media-item.files-replaced.event";
import type { UUID } from "node:crypto";

/** A month, as Riven can take a while to find another release */
const noteTtlSeconds = 30 * 24 * 60 * 60;

const noteKey = (itemId: UUID) => `removed-file:${itemId}`;

/**
 * Remembers the file each movie or episode lost, until it has one again.
 *
 * @param files The path each item's file had in the VFS
 */
export async function noteRemovedFiles(files: Map<UUID, string>) {
  try {
    await Promise.all(
      files
        .entries()
        .map(async ([itemId, path]) =>
          redisCache.set(noteKey(itemId), path, { ttl: noteTtlSeconds }),
        ),
    );
  } catch (error) {
    // Only what media servers are told depends on it, never the change itself
    logger.debug(`Couldn't note the files that were removed: ${String(error)}`);
  }
}

/**
 * The files that took another one's place, for the movies and episodes that
 * lost one earlier and have one now, under another name. Each is only told once.
 */
export async function takeReplacedFiles(
  em: EntityManager,
  itemIds: UUID[],
): Promise<ReplacedFile[]> {
  const entries = await em
    .getRepository(MediaEntry)
    .find({ mediaItem: { $in: itemIds } }, { populate: ["mediaItem"] });

  const files = await Promise.all(
    entries.map(async (entry) => {
      const previousPath = await redisCache.get(noteKey(entry.mediaItem.id));

      if (!previousPath) {
        return [];
      }

      await redisCache.delete(noteKey(entry.mediaItem.id));

      const path = getVfsPath(entry);

      return path === previousPath ? [] : [{ previousPath, path }];
    }),
  );

  return files.flat();
}
