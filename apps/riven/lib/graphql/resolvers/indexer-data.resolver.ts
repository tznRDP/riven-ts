import { IndexerData } from "@repo/util-plugin-sdk/dto/types/indexer-data.type";
import { Ratings } from "@repo/util-plugin-sdk/dto/types/ratings.type";
import { MediaItemUnion } from "@repo/util-plugin-sdk/dto/unions/media-item.union";

import { FieldResolver, Resolver, Root, Authorized } from "type-graphql";

import { CoreContext } from "#graphql/decorators/core-context.ts";

import { ItemRatings } from "./ratings.resolver.ts";

@Authorized()
@Resolver(() => IndexerData)
export class IndexerDataResolver {
  /**
   * The scores the indexer brought with the item. `RatingsResolver` adds those
   * from other sources.
   */
  @FieldResolver(() => Ratings)
  public ratings(@Root() indexerData: IndexerData): Ratings {
    return Object.assign(new ItemRatings(), indexerData.ratings, {
      item: indexerData,
    });
  }

  @FieldResolver(() => MediaItemUnion, { nullable: true })
  public async mediaItem(
    @Root() indexerData: IndexerData,
    @CoreContext() { services: { mediaItemService } }: CoreContext,
  ) {
    return mediaItemService.getMediaItemByExternalId(
      indexerData.id,
      indexerData.type,
    );
  }
}
