import { Field, Int, ObjectType } from "type-graphql";

@ObjectType({
  description: "The next episode of a show that TMDB has scheduled.",
})
export class TmdbNextEpisode {
  @Field(() => Int)
  public seasonNumber!: number;

  @Field(() => Int)
  public episodeNumber!: number;

  @Field(() => Date, {
    nullable: true,
    description:
      "When it airs, as midnight UTC on that day, so it shows as the same date anywhere.",
  })
  public airDate!: Date | null;
}
