import { z } from "zod";

/** How many items one call acts on. Riven takes up to 50. */
export const libraryItemBatchSize = 25;

export const LibraryItemBatch = z.object({
  mediaItemIds: z.array(z.string()).min(1).max(libraryItemBatchSize),
});
