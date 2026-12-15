import { Field, ID, InputType } from "type-graphql";

import type { UUID } from "node:crypto";

@InputType({
  description: "A release to download for a media item, picked by hand.",
})
export class StartManualScrapeInput {
  @Field(() => ID)
  public mediaItemId!: UUID;

  @Field(() => ID, { description: "The release's info hash." })
  public infoHash!: string;
}
