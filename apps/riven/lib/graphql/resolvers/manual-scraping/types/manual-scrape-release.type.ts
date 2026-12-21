import { Stream } from "@repo/util-plugin-sdk/dto/entities";

import { JSONObjectResolver } from "graphql-scalars";
import { Field, Float, Int, ObjectType } from "type-graphql";

import type { ParsedData } from "@repo/util-rank-torrent-name";

@ObjectType({
  description:
    "A release Riven has for a media item, to pick from when scraping by hand.",
})
export class ManualScrapeRelease {
  @Field(() => Stream)
  public stream!: Stream;

  @Field(() => JSONObjectResolver, {
    description:
      "What Riven reads from the release's name now. The stream's parsed data is what it read when it found the release, so it misses any change since to how names are read.",
  })
  public parsedData!: ParsedData;

  @Field({
    description: "Whether the item's files come from this release now.",
  })
  public isCurrent!: boolean;

  @Field({ description: "Whether the release is blacklisted for the item." })
  public isBlacklisted!: boolean;

  @Field(() => Boolean, {
    nullable: true,
    description:
      "Whether a downloader has the release cached, so it can be used straight away. Null when that couldn't be checked.",
  })
  public isCached!: boolean | null;

  @Field(() => Float, {
    nullable: true,
    description:
      "The total size of the release's files in bytes, known when a downloader has it cached.",
  })
  public size!: number | null;

  @Field(() => Int, {
    nullable: true,
    description:
      "The release's rank under the selected ranking profile. Null when the profile filters it out.",
  })
  public rank!: number | null;

  @Field(() => String, {
    nullable: true,
    description: "Why the selected ranking profile filters the release out.",
  })
  public filteredReason!: string | null;
}
