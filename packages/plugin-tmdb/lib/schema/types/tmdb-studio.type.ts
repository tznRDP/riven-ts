import { Field, ID, ObjectType } from "type-graphql";

@ObjectType({ description: "A studio on TMDB that makes movies or shows." })
export class TmdbStudio {
  @Field(() => ID, { description: "The studio's TMDB ID." })
  public id!: string;

  @Field()
  public name!: string;

  @Field(() => String, {
    nullable: true,
    description:
      "Its logo in white and light grey, for a dark background. TMDB doesn't have one of every studio.",
  })
  public logoUrl!: string | null;
}
