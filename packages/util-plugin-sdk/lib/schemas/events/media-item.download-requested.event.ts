import z from "zod";

import { DebridFile } from "../torrents/debrid-file.ts";
import { createEventHandlerSchema } from "../utilities/create-event-handler-schema.ts";
import { createProgramEventSchema } from "../utilities/create-program-event-schema.ts";

/**
 * Event emitted when a download has been requested for an scraped media item.
 */
export const MediaItemDownloadRequestedEvent = createProgramEventSchema(
  "media-item.download.requested",
  z.object({
    infoHash: z.hash("sha1"),
    provider: z.string().nullable(),
  }),
);

export type MediaItemDownloadRequestedEvent = z.infer<
  typeof MediaItemDownloadRequestedEvent
>;

export const MediaItemDownloadRequestedResponse = z.discriminatedUnion(
  "success",
  [
    z.object({
      success: z.literal(true),
      data: z.object({
        torrentId: z.string().min(1),
        files: z.array(DebridFile).min(1),
      }),
    }),
    z.object({
      success: z.literal(false),
      /**
       * The status code the provider answered with. `202 Accepted` means it took the
       * torrent, but doesn't have its files yet.
       */
      statusCode: z.int().positive(),
      /** What the provider said about it, when it said more than the status code */
      reason: z.string().optional(),
    }),
  ],
);

export type MediaItemDownloadRequestedResponse = z.infer<
  typeof MediaItemDownloadRequestedResponse
>;

export const MediaItemDownloadRequestedEventHandler = createEventHandlerSchema(
  MediaItemDownloadRequestedEvent,
  MediaItemDownloadRequestedResponse,
);
