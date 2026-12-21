import { Field, Float, Int, ObjectType } from "type-graphql";

@ObjectType({
  description:
    "A video file of a release, with the episodes it goes to in a manual scrape.",
})
export class ManualScrapeFile {
  @Field({ description: "The file's path in the release." })
  public path!: string;

  @Field()
  public name!: string;

  @Field(() => Float, { description: "The file's size in bytes." })
  public size!: number;

  @Field(() => Int, {
    nullable: true,
    description:
      "The season of the episodes the file goes to. Null when Riven couldn't place it.",
  })
  public seasonNumber!: number | null;

  @Field(() => [Int], {
    description:
      "The episodes the file goes to: two or more for a double episode, none when Riven couldn't place it.",
  })
  public episodeNumbers!: number[];
}

@ObjectType({
  description: "An episode that a manual scrape can give a file to.",
})
export class ManualScrapeEpisode {
  @Field(() => Int)
  public seasonNumber!: number;

  @Field(() => Int)
  public number!: number;

  @Field(() => Int, {
    description: "The episode's number counting from the show's start.",
  })
  public absoluteNumber!: number;

  @Field()
  public title!: string;
}

@ObjectType({
  description:
    "A release's video files, mapped to episodes the way Riven would, for Manual Scrape's Files step.",
})
export class ManualScrapeFiles {
  @Field(() => Boolean, {
    nullable: true,
    description:
      "Whether a downloader has the release cached, which is how its files are known. Null when that couldn't be checked.",
  })
  public isCached!: boolean | null;

  @Field(() => [ManualScrapeFile], {
    description:
      "The release's video files, the ones Riven could place first, in episode order.",
  })
  public files!: ManualScrapeFile[];

  @Field(() => [ManualScrapeEpisode], {
    description: "The episodes the release can give files to, in order.",
  })
  public episodes!: ManualScrapeEpisode[];
}
