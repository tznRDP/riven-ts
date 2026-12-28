import z from "zod";

import { MediaItemInstance } from "../media/media-item-instance.ts";
import { createEventHandlerSchema } from "../utilities/create-event-handler-schema.ts";
import { createProgramEventSchema } from "../utilities/create-program-event-schema.ts";

/**
 * A file that took the place of another one, for the same movie or episode.
 *
 * The paths are from the root of Riven's VFS, e.g.
 * "/movies/Inception (2010) {tmdb-27205}/Inception (2010) {tmdb-27205}.mkv".
 */
export const ReplacedFile = z.object({
  previousPath: z.string().min(1),
  path: z.string().min(1),
});

export type ReplacedFile = z.infer<typeof ReplacedFile>;

/**
 * Event emitted when a download gave a movie, or episodes, a file under another
 * name than the one Riven had for them before. The previous files are gone.
 *
 * Files that were replaced under the same name aren't included.
 */
export const MediaItemFilesReplacedEvent = createProgramEventSchema(
  "media-item.files.replaced",
  z.object({
    item: MediaItemInstance,
    files: z.array(ReplacedFile).min(1),
    /** When the files were replaced, in milliseconds since the Unix epoch */
    replacedAt: z.number(),
  }),
);

export type MediaItemFilesReplacedEvent = z.infer<
  typeof MediaItemFilesReplacedEvent
>;

export const MediaItemFilesReplacedEventHandler = createEventHandlerSchema(
  MediaItemFilesReplacedEvent,
);
