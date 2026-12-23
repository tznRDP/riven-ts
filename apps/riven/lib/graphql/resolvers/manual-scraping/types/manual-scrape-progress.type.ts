import { Field, ObjectType } from "type-graphql";

import { ManualScrapeStatus } from "./enums/manual-scrape-status.enum.ts";

@ObjectType({
  description: "How getting a release picked by hand is going.",
})
export class ManualScrapeProgress {
  @Field(() => ManualScrapeStatus)
  public status!: ManualScrapeStatus;

  @Field(() => String, {
    nullable: true,
    description:
      "Why the release couldn't be used, in plain words. Null unless it failed.",
  })
  public failureReason!: string | null;
}
