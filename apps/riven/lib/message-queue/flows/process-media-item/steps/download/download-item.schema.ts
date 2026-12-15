import { UUID } from "@repo/util-plugin-sdk/schemas/utilities/uuid.schema";

import z from "zod";

import { createFlowJobBuilder } from "#message-queue/utilities/create-flow-job-builder.ts";
import { createFlowSchema } from "#message-queue/utilities/create-flow-schema.ts";
import { JobContext } from "#message-queue/utilities/job-context.ts";

import { FindValidTorrentFlow } from "./steps/find-valid-torrent/find-valid-torrent.schema.ts";

export const DownloadItemFlow = createFlowSchema("download-item", {
  context: JobContext.required({ mediaItemId: true }),
  children: FindValidTorrentFlow.shape.output,
  input: z.object({
    id: UUID,
    /** Whether the release was picked by hand, so it replaces the item's files */
    isManualScrape: z.literal(true).optional(),
  }),
});

export type DownloadItemFlow = z.infer<typeof DownloadItemFlow>;

export const downloadItemProcessorSchema = DownloadItemFlow.shape.processor;

export const createDownloadItemJob = createFlowJobBuilder(DownloadItemFlow);
