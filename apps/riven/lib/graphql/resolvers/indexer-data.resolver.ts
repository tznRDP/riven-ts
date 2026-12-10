import { MdblistAPI, plugin as mdblistPlugin } from "@repo/plugin-mdblist";
import { IndexerData } from "@repo/util-plugin-sdk/dto/types/indexer-data.type";
import { Ratings } from "@repo/util-plugin-sdk/dto/types/ratings.type";
import { MediaItemUnion } from "@repo/util-plugin-sdk/dto/unions/media-item.union";

import { setTimeout } from "node:timers/promises";
import { Ctx, FieldResolver, Resolver, Root, Authorized } from "type-graphql";

import { CoreContext } from "#graphql/decorators/core-context.ts";

import type { ApolloServerContext } from "#graphql/context.ts";

/**
 * How long a page waits for MDBList's IMDb rating before showing the item
 * without it. MDBList's answer is still kept for the next visit.
 */
const imdbRatingTimeoutMs = 3000;

@Authorized()
@Resolver(() => IndexerData)
export class IndexerDataResolver {
  /**
   * The scores the indexer brought with the item (e.g. TMDB's), plus IMDb's
   * from MDBList when the MDBList plugin is enabled.
   */
  @FieldResolver(() => Ratings)
  public async ratings(
    @Root() indexerData: IndexerData,
    @Ctx() { plugins, logger }: ApolloServerContext,
  ): Promise<Ratings> {
    const ratings = Object.assign(new Ratings(), indexerData.ratings);
    const mdblist = plugins
      .get(mdblistPlugin.name)
      ?.dataSources.get(MdblistAPI);

    // Shows TMDB has no TVDB ID for aren't requestable, and have no ID MDBList knows
    if (ratings.imdb || !mdblist || !indexerData.isRequestable) {
      return ratings;
    }

    try {
      ratings.imdb = await Promise.race([
        mdblist.getImdbRating(indexerData.type, indexerData.id),
        setTimeout(imdbRatingTimeoutMs, null, { ref: false }),
      ]);
    } catch (error) {
      logger.warn(`Unable to get the IMDb rating of ${indexerData.title}`, {
        err: error,
      });
    }

    return ratings;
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
