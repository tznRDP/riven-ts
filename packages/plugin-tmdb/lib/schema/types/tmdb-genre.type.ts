import { Field, ID, ObjectType } from "type-graphql";

@ObjectType({
  description: "One of the genres TMDB sorts movies or shows into.",
})
export class TmdbGenre {
  @Field(() => ID, { description: "The genre's TMDB ID." })
  public id!: string;

  @Field()
  public name!: string;

  /**
   * The backdrops of all the genres listed with this one, by genre ID. They're
   * picked together, so no two genres get the same one.
   */
  public getBackdropUrls!: () => Promise<ReadonlyMap<string, string>>;
}
