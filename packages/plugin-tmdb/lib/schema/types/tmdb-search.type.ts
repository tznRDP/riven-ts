import { Field, ObjectType } from "type-graphql";

@ObjectType({
  description:
    "A search of TMDB, for what `search` doesn't return: people, studios and how many results there are.",
})
export class TmdbSearch {
  @Field({ description: "What's searched for." })
  public query!: string;
}
