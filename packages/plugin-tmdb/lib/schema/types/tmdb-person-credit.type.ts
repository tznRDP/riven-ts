import { Field, ObjectType } from "type-graphql";

import { TmdbIndexerData } from "./tmdb-indexer-data.type.ts";

@ObjectType({
  description:
    "A movie or show in a person's credits, with what they did in it.",
})
export class TmdbPersonCredit {
  @Field(() => TmdbIndexerData)
  public item!: TmdbIndexerData;

  @Field(() => [String], {
    description:
      "The characters they played, or the jobs they did, like Director and Writer.",
  })
  public roles!: string[];
}
