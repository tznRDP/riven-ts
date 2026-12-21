import { Field, ID, InputType } from "type-graphql";

import { ManualScrapeFileInput } from "./manual-scrape-file.input.ts";

import type { UUID } from "node:crypto";

@InputType({
  description: "A release to download for a media item, picked by hand.",
})
export class StartManualScrapeInput {
  @Field(() => ID)
  public mediaItemId!: UUID;

  @Field(() => ID, { description: "The release's info hash." })
  public infoHash!: string;

  @Field(() => [ManualScrapeFileInput], {
    nullable: true,
    description:
      "For a show, a season or an episode: the release's files mapped to episodes by hand, which are used instead of Riven's own matching. Files left out aren't used.",
  })
  public files?: ManualScrapeFileInput[] | null;
}
