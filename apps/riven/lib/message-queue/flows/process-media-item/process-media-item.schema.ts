import { MediaItemType } from "@repo/util-plugin-sdk/dto/enums/media-item-type.enum";
import { UUID } from "@repo/util-plugin-sdk/schemas/utilities/uuid.schema";

import z from "zod";

import { ManualMappedFile } from "#message-queue/flows/process-media-item/steps/download/steps/find-valid-torrent/find-valid-torrent.schema.ts";
import { createFlowJobBuilder } from "#message-queue/utilities/create-flow-job-builder.ts";
import { createFlowSchema } from "#message-queue/utilities/create-flow-schema.ts";
import { JobContext } from "#message-queue/utilities/job-context.ts";

export const ProcessMediaItemFlow = createFlowSchema("process-media-item", {
  context: JobContext.required({ mediaItemId: true }),
  input: z.object({
    step: z.enum([
      "scrape",
      "validate-scrape",
      "download",
      "validate-download",
      "complete",
    ]),
    mediaItem: z.object({
      id: UUID,
      type: MediaItemType,
      fullTitle: z.string(),
    }),
    isRootItem: z.boolean().default(true),
    /**
     * A release picked by hand to download for the item, in place of the one
     * Riven would rank highest. A failure doesn't schedule another scrape.
     */
    manualScrape: z
      .object({
        infoHash: z.hash("sha1"),
        /** The files mapped by hand, which are used instead of matching them */
        files: z.array(ManualMappedFile).min(1).optional(),
      })
      .optional(),
  }),
});

export type ProcessMediaItemFlow = z.infer<typeof ProcessMediaItemFlow>;

export const processMediaItemProcessorSchema =
  ProcessMediaItemFlow.shape.processor;

export const createProcessMediaItemJob =
  createFlowJobBuilder(ProcessMediaItemFlow);
