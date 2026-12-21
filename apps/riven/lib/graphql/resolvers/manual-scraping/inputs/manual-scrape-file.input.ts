import { Field, InputType, Int } from "type-graphql";

@InputType({
  description:
    "A file of a release picked by hand, and the episodes it goes to, as mapped in Manual Scrape's Files step.",
})
export class ManualScrapeFileInput {
  @Field({ description: "The file's path in the release." })
  public path!: string;

  @Field(() => Int)
  public seasonNumber!: number;

  @Field(() => [Int], {
    description: "Two or more for a double episode.",
  })
  public episodeNumbers!: number[];
}
