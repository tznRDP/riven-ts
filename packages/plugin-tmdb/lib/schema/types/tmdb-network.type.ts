import { Field, ID, ObjectType } from "type-graphql";

@ObjectType({
  description:
    "A TV network or streaming service a show airs on, like Netflix.",
})
export class TmdbNetwork {
  @Field(() => ID, { description: "The network's TMDB ID." })
  public id!: string;

  @Field()
  public name!: string;
}
