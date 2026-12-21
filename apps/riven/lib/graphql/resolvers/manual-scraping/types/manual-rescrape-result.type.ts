import { Field, Int, ObjectType } from "type-graphql";

@ObjectType({
  description: "What a manual re-scrape of a media item found.",
})
export class ManualRescrapeResult {
  @Field(() => Int, {
    description: "How many releases the scrapers found for the item.",
  })
  public foundCount!: number;

  @Field(() => Int, {
    description:
      "How many of them fit the item. A season only takes releases of the whole season, and a show of the whole show or a season.",
  })
  public fittingCount!: number;

  @Field(() => Int, {
    description: "How many of the ones that fit Riven didn't have.",
  })
  public newCount!: number;
}
