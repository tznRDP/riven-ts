import { Field, Int, ObjectType } from "type-graphql";

import { TmdbPersonSummary } from "./tmdb-person-summary.type.ts";

@ObjectType({
  description:
    "Someone in a search of everything on TMDB, and their place among the movies and shows.",
})
export class TmdbRankedPerson {
  @Field(() => Int, {
    description:
      "How many of the page's movies, shows and people TMDB puts before them.",
  })
  public position!: number;

  @Field(() => TmdbPersonSummary)
  public person!: TmdbPersonSummary;
}
