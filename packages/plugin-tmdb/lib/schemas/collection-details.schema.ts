import z from "zod";

/**
 * The response of `collection/{id}`. TMDB's spec gives the collection's movies
 * the `name` fields of shows, which would drop their titles.
 */
export const CollectionDetails = z.object({
  id: z.int(),
  name: z.string(),
  overview: z.string().optional(),
  poster_path: z.string().nullish(),
  backdrop_path: z.string().nullish(),
  parts: z.array(
    z.object({
      id: z.int(),
      title: z.string().optional(),
      overview: z.string().optional(),
      poster_path: z.string().nullish(),
      backdrop_path: z.string().nullish(),
      original_language: z.string().optional(),
      genre_ids: z.array(z.int()).optional(),
      release_date: z.string().optional(),
    }),
  ),
});
