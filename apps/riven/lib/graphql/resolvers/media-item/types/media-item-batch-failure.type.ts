import { Field, ID, ObjectType } from "type-graphql";

@ObjectType({
  description: "A media item that an action refused or failed on.",
})
export class MediaItemBatchFailure {
  @Field(() => ID)
  public id!: string;

  @Field()
  public reason!: string;
}
