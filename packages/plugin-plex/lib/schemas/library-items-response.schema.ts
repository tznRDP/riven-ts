import z from "zod";

/** Plex describes these as booleans in JSON, and has them as 0 and 1 in XML */
const PlexBoolean = z.union([
  z.boolean(),
  z.literal([0, 1, "0", "1"]).transform((value) => Number(value) === 1),
]);

/** A version of a movie or episode, with one part unless its file is split up */
const LibraryItemVersion = z.object({
  id: z.int().positive(),
  Part: z
    .array(
      z.object({
        file: z.string().optional(),
        // Only there when Plex was asked to check the files
        exists: PlexBoolean.optional(),
        accessible: PlexBoolean.optional(),
      }),
    )
    .default([]),
});

const LibraryItem = z.object({
  // It's part of the address of a request that removes something, so nothing but an ID will do
  ratingKey: z.string().regex(/^\d+$/u),
  Media: z.array(LibraryItemVersion).default([]),
});

export type LibraryItem = z.infer<typeof LibraryItem>;

export const LibraryItemsResponse = z.object({
  MediaContainer: z.object({
    Metadata: z.array(LibraryItem).default([]),
  }),
});

export type LibraryItemsResponse = z.input<typeof LibraryItemsResponse>;
