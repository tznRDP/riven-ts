import z from "zod";

import { movieDetails200Schema } from "../__generated__/zod/movieDetailsSchema.ts";

/**
 * The response of `movie/{id}`. TMDB's spec leaves out the movie's own
 * `origin_country`, and doesn't describe `belongs_to_collection`.
 */
export const MovieDetails = movieDetails200Schema.extend({
  origin_country: z.array(z.string()).optional(),
  // A collection in a shape TMDB doesn't usually send is left out, rather than failing the movie
  // oxlint-disable-next-line unicorn/prefer-top-level-await - zod's .catch() isn't a promise function
  belongs_to_collection: z
    .object({
      id: z.int(),
      name: z.string(),
      poster_path: z.string().nullish(),
      backdrop_path: z.string().nullish(),
    })
    .nullish()
    .catch(null),
});
