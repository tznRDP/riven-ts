import { Field, ID, ObjectType } from "type-graphql";

@ObjectType({
  description:
    "A person in a list from TMDB, by the ID their page is looked up with.",
})
export class TmdbPersonSummary {
  @Field(() => ID, { description: "The person's TMDB ID." })
  public id!: string;

  @Field()
  public name!: string;

  @Field(() => String, { nullable: true })
  public profileUrl!: string | null;

  @Field(() => String, {
    nullable: true,
    description:
      "What they're best known as, like Actress, Director or Writer. Departments without one word for what they do, like Sound, keep their name.",
  })
  public profession!: string | null;
}
