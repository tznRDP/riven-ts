import { DebridFile } from "@repo/util-plugin-sdk/schemas/torrents/debrid-file";
import { UUID } from "@repo/util-plugin-sdk/schemas/utilities/uuid.schema";

import z from "zod";

import { createFlowJobBuilder } from "#message-queue/utilities/create-flow-job-builder.ts";
import { createPluginResultSchema } from "#message-queue/utilities/create-flow-plugin-result-schema.ts";
import { createFlowSchema } from "#message-queue/utilities/create-flow-schema.ts";
import { JobContext } from "#message-queue/utilities/job-context.ts";

import type { RankedResult } from "@repo/util-rank-torrent-name";

export const MatchedFile = DebridFile.extend({
  matchedMediaItemId: UUID,
  isCachedFile: z.boolean(),
}).refine(
  (file) => file.isCachedFile || file.link !== undefined,
  "File must have a download URL",
);

export type MatchedFile = z.infer<typeof MatchedFile>;

/**
 * A file of a release picked by hand, with the episodes it goes to, as they
 * were mapped in Manual Scrape's Files step.
 */
export const ManualMappedFile = z.object({
  path: z.string().min(1),
  seasonNumber: z.int().nonnegative(),
  episodeNumbers: z.array(z.int().nonnegative()).min(1),
});

export type ManualMappedFile = z.infer<typeof ManualMappedFile>;

export const ValidTorrent = z.object({
  torrentId: z.string().min(1),
  infoHash: z.hash("sha1"),
  provider: z.string().nullable(),
  files: z.array(MatchedFile).min(1),
});

export type ValidTorrent = z.infer<typeof ValidTorrent>;

export const FindValidTorrentFlow = createFlowSchema(
  "download-item.find-valid-torrent",
  {
    context: JobContext.required({ mediaItemId: true }),
    children: z.array(z.custom<RankedResult>()),
    input: z.object({
      id: UUID,
      itemTitle: z.string().min(1),
      failedInfoHashes: z.array(z.hash("sha1")),
      /**
       * A release picked by hand, tried on its own instead of the ranked
       * releases, with lighter checks on its files.
       */
      manualScrape: z
        .object({
          infoHash: z.hash("sha1"),
          /**
           * Unique to the attempt, so its downloader and validation jobs run
           * afresh instead of reusing those of earlier attempts.
           */
          attemptId: z.string().min(1),
          /** The files mapped by hand, which are used instead of matching them */
          files: z.array(ManualMappedFile).min(1).optional(),
        })
        .optional(),
    }),
    output: z
      .union([
        createPluginResultSchema(ValidTorrent),
        z.object({
          /**
           * Why a release picked by hand can't be used, for the person who
           * picked it.
           */
          failureReason: z.string().min(1),
        }),
      ])
      .nullable(),
  },
);

export type FindValidTorrentFlow = z.infer<typeof FindValidTorrentFlow>;

export const findValidTorrentProcessorSchema =
  FindValidTorrentFlow.shape.processor;

export const createFindValidTorrentJob =
  createFlowJobBuilder(FindValidTorrentFlow);
