import { RequestContext } from "@mikro-orm/core";
import assert from "node:assert";

import type { MediaItemBatchResult } from "../types/media-item-batch-result.type.ts";
import type { EntityManager } from "@mikro-orm/core";
import type { UUID } from "node:crypto";

/** Few enough that Riven answers before anything in between gives up on it. */
const maxBatchSize = 50;

/**
 * Runs an action on each media item, one at a time, and reports which ones
 * succeeded. Each gets a database session of its own, so one that fails leaves
 * nothing behind for the next.
 */
export async function runMediaItemBatch(
  em: EntityManager,
  ids: readonly UUID[],
  action: (id: UUID) => Promise<unknown>,
): Promise<MediaItemBatchResult> {
  assert.ok(
    ids.length <= maxBatchSize,
    `At most ${maxBatchSize.toString()} items can be changed at once`,
  );

  const result: MediaItemBatchResult = { succeeded: [], failed: [] };

  for (const id of new Set(ids)) {
    try {
      await RequestContext.create(em, async () => action(id));

      result.succeeded.push(id);
    } catch (error) {
      result.failed.push({
        id,
        reason: error instanceof Error ? error.message : String(error),
      });
    }
  }

  return result;
}
