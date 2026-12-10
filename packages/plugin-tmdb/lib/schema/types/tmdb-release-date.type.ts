import { Field, ObjectType } from "type-graphql";

import { TmdbReleaseType } from "../enums/release-type.enum.ts";

@ObjectType({
  description:
    "When a movie came out, or comes out, in one way, such as in cinemas or digitally.",
})
export class TmdbReleaseDate {
  @Field(() => TmdbReleaseType.enum)
  public type!: TmdbReleaseType;

  @Field(() => Date)
  public date!: Date;
}
