import { Field, ID, ObjectType } from "type-graphql";

@ObjectType({
  description:
    "A person on TMDB, such as a show's creator, by the ID their page is looked up with.",
})
export class TmdbPersonRef {
  @Field(() => ID, { description: "The person's TMDB ID." })
  public id!: string;

  @Field()
  public name!: string;
}
