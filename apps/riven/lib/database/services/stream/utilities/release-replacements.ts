import {
  Episode,
  MediaItem,
  Season,
  Stream,
} from "@repo/util-plugin-sdk/dto/entities";

import z from "zod";

import { logger } from "#utilities/logger/logger.ts";
import { redisCache } from "#utilities/redis-cache.ts";

import type { EntityManager } from "@mikro-orm/core";
import type { UUID } from "node:crypto";

/**
 * What Riven remembers about a release it's getting another one for, to log
 * what replaced it once the download is done: the file that wouldn't play, the
 * release and why it's being replaced.
 */
export const ReleaseReplacementNote = z.object({
  path: z.string(),
  release: z.string(),
  reason: z.string(),
  /** Whether Riven already logged that it found no release to use */
  isFailureLogged: z.boolean().default(false),
});

export type ReleaseReplacementNote = z.infer<typeof ReleaseReplacementNote>;

/** A week: long enough for Riven's retries to find a release */
const noteTtlSeconds = 7 * 24 * 60 * 60;

const noteKey = (itemId: UUID) => `release-replacement:${itemId}`;

export async function saveReleaseReplacementNote(
  itemId: UUID,
  note: ReleaseReplacementNote,
) {
  await redisCache.set(noteKey(itemId), JSON.stringify(note), {
    ttl: noteTtlSeconds,
  });
}

/**
 * The item and the season and show it belongs to: a replacement is noted for
 * the item Riven processes again, which can be the season or show whose
 * download finishes it, or whose episodes do.
 */
async function getItemAndAncestorIds(item: MediaItem) {
  if (item instanceof Episode) {
    const season = await item.season.loadOrFail();
    const show = await season.getShow();

    return [item.id, season.id, show.id];
  }

  if (item instanceof Season) {
    const show = await item.getShow();

    return [item.id, show.id];
  }

  return [item.id];
}

/**
 * Logs what replaced a release Riven was getting another one for, for the
 * item or the season or show it belongs to. With no release picked, it logs
 * once that none was found yet and keeps the note, so a release picked on a
 * later try is logged too.
 *
 * @param infoHash The release picked, or `null` when Riven found none to use
 */
export async function settleReleaseReplacements(
  em: EntityManager,
  itemId: UUID,
  infoHash: string | null,
) {
  const item = await em.findOneOrFail(MediaItem, itemId);
  const stream = infoHash ? await em.findOne(Stream, { infoHash }) : null;
  const picked = stream?.parsedData.rawTitle ?? infoHash;

  for (const id of await getItemAndAncestorIds(item)) {
    const saved = await redisCache.get(noteKey(id));

    if (!saved) {
      continue;
    }

    const note = ReleaseReplacementNote.parse(JSON.parse(saved));

    if (picked) {
      logger.info(
        `Replaced the release for ${note.path}: ${note.reason}. Riven picked ${picked} for ${item.fullTitle}`,
      );

      await redisCache.delete(noteKey(id));
    } else if (!note.isFailureLogged) {
      logger.warn(
        `Couldn't replace the release for ${note.path} yet: ${note.reason}. Riven found no other release to use for ${item.fullTitle}, and keeps trying`,
      );

      await saveReleaseReplacementNote(id, { ...note, isFailureLogged: true });
    }
  }
}
