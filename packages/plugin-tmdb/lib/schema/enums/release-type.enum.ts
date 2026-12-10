import { registerEnumType } from "type-graphql";
import z from "zod";

/**
 * The ways a movie comes out, from TMDB's release types. Premieres (TMDB's
 * type 1) are left out, as a festival screening doesn't make a movie
 * watchable.
 */
export const TmdbReleaseType = z.enum([
  "limited_theatrical",
  "theatrical",
  "digital",
  "physical",
  "tv",
]);

export type TmdbReleaseType = z.infer<typeof TmdbReleaseType>;

registerEnumType(TmdbReleaseType.enum, {
  name: "TMDBReleaseType",
});
