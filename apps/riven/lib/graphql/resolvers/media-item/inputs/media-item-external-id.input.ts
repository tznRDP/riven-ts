import { TopLevelMediaItemType } from "@repo/util-plugin-sdk/dto/enums/top-level-media-item-type.enum";

import { Field, ID, InputType } from "type-graphql";

/**
 * A movie or show, by the external ID Riven requests it with:
 * the TMDB ID for movies, and the TVDB ID for shows.
 */
@InputType()
export class MediaItemExternalIdInput {
  @Field(() => ID)
  public id!: string;

  @Field(() => TopLevelMediaItemType.enum)
  public type!: TopLevelMediaItemType;
}
