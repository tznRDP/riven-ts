import { registerEnumType } from "type-graphql";
import z from "zod";

/** What a search of TMDB looks through. */
export const TmdbSearchType = z.enum([
  "all",
  "movie",
  "show",
  "person",
  "studio",
]);

export type TmdbSearchType = z.infer<typeof TmdbSearchType>;

registerEnumType(TmdbSearchType.enum, {
  name: "TMDBSearchType",
  description: "What a search of TMDB looks through.",
  valuesConfig: {
    all: {
      description:
        "Movies, shows and people. TMDB only searches studios on their own.",
    },
  },
});
