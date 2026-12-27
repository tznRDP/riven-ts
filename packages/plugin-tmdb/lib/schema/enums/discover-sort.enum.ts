import { registerEnumType } from "type-graphql";
import z from "zod";

/** What puts a list from TMDB's discover in order. */
export const TmdbDiscoverSort = z.enum(["popularity", "score", "newest"]);

export type TmdbDiscoverSort = z.infer<typeof TmdbDiscoverSort>;

registerEnumType(TmdbDiscoverSort.enum, {
  name: "TMDBDiscoverSort",
  description: "What puts a list in order. Each starts with the highest.",
  valuesConfig: {
    popularity: { description: "How popular they are on TMDB right now." },
    score: {
      description:
        "The score TMDB's users gave them. With a minimum of votes, or it starts with what a single user loved.",
    },
    newest: {
      description:
        "When they came out. What's still to come is left out, unless it's asked for.",
    },
  },
});
