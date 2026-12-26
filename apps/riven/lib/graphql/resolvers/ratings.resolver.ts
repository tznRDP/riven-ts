import { MdblistAPI, plugin as mdblistPlugin } from "@repo/plugin-mdblist";
import { SeerrAPI, plugin as seerrPlugin } from "@repo/plugin-seerr";
import { Rating } from "@repo/util-plugin-sdk/dto/types/rating.type";
import { Ratings } from "@repo/util-plugin-sdk/dto/types/ratings.type";

import { setTimeout } from "node:timers/promises";
import { Authorized, Ctx, FieldResolver, Resolver, Root } from "type-graphql";

import type { ApolloServerContext } from "#graphql/context.ts";
import type { IndexerData } from "@repo/util-plugin-sdk/dto/types/indexer-data.type";

/**
 * How long a page waits for a score from another source before showing the item
 * without it. The answer is still kept for the next visit.
 */
const lookupTimeoutMs = 3000;

type RottenTomatoesRatings = Pick<
  Ratings,
  "rottenTomatoes" | "rottenTomatoesAudience"
>;

/**
 * The scores the indexer brought with an item, and the item itself, so those
 * from other sources can be looked up when they're asked for.
 */
export class ItemRatings extends Ratings {
  public item!: IndexerData;

  /** The critics' and the audience's scores come in one answer. */
  public rottenTomatoesLookup?: Promise<RottenTomatoesRatings | null>;
}

/**
 * An item's scores: the indexer's own (e.g. TMDB's), IMDb's from the MDBList
 * plugin, and Rotten Tomatoes' from the Seerr plugin, each while its plugin is
 * enabled.
 */
@Authorized()
@Resolver(() => Ratings)
export class RatingsResolver {
  @FieldResolver(() => Rating, { nullable: true })
  public async imdb(
    @Root() ratings: ItemRatings,
    @Ctx() context: ApolloServerContext,
  ): Promise<Rating | null> {
    const { item } = ratings;
    const mdblist = context.plugins
      .get(mdblistPlugin.name)
      ?.dataSources.get(MdblistAPI);

    // Shows TMDB has no TVDB ID for aren't requestable, and have no ID MDBList knows
    if (ratings.imdb || !mdblist || !item.isRequestable) {
      return ratings.imdb ?? null;
    }

    return this.#lookUp(
      mdblist.getImdbRating(item.type, item.id),
      `IMDb rating of ${item.title}`,
      context,
    );
  }

  @FieldResolver(() => Rating, { nullable: true })
  public async rottenTomatoes(
    @Root() ratings: ItemRatings,
    @Ctx() context: ApolloServerContext,
  ): Promise<Rating | null> {
    if (ratings.rottenTomatoes) {
      return ratings.rottenTomatoes;
    }

    const found = await this.#getRottenTomatoesRatings(ratings, context);

    return found?.rottenTomatoes ?? null;
  }

  @FieldResolver(() => Rating, { nullable: true })
  public async rottenTomatoesAudience(
    @Root() ratings: ItemRatings,
    @Ctx() context: ApolloServerContext,
  ): Promise<Rating | null> {
    if (ratings.rottenTomatoesAudience) {
      return ratings.rottenTomatoesAudience;
    }

    const found = await this.#getRottenTomatoesRatings(ratings, context);

    return found?.rottenTomatoesAudience ?? null;
  }

  async #getRottenTomatoesRatings(
    ratings: ItemRatings,
    context: ApolloServerContext,
  ) {
    const { item } = ratings;
    const seerr = context.plugins
      .get(seerrPlugin.name)
      ?.dataSources.get(SeerrAPI);

    if (!seerr || !item.tmdbId) {
      return null;
    }

    ratings.rottenTomatoesLookup ??= this.#lookUp(
      seerr.getRottenTomatoesRatings(item.type, item.tmdbId),
      `Rotten Tomatoes scores of ${item.title}`,
      context,
    );

    return ratings.rottenTomatoesLookup;
  }

  /** Waits for a lookup, but not for long, and does without it if it fails. */
  async #lookUp<T>(
    lookup: Promise<T>,
    description: string,
    { logger }: ApolloServerContext,
  ): Promise<T | null> {
    try {
      return await Promise.race([
        lookup,
        setTimeout(lookupTimeoutMs, null, { ref: false }),
      ]);
    } catch (error) {
      logger.warn(`Unable to get the ${description}`, { err: error });

      return null;
    }
  }
}
