import { Field, ID, ObjectType } from "type-graphql";

import { MediaItemBatchFailure } from "./media-item-batch-failure.type.ts";

@ObjectType({
  description: "The outcome of an action on a list of media items.",
})
export class MediaItemBatchResult {
  @Field(() => [ID])
  public succeeded!: string[];

  @Field(() => [MediaItemBatchFailure])
  public failed!: MediaItemBatchFailure[];
}
