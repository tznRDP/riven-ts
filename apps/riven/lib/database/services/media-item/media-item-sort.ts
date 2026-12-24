import z from "zod";

/**
 * The orders the library can be listed in: by title, or with the items added
 * last, or released last, first.
 */
export const MediaItemSort = z.enum([
  "title",
  "recently_added",
  "release_date",
]);

export type MediaItemSort = z.infer<typeof MediaItemSort>;
