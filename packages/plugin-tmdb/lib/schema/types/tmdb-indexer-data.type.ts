import { IndexerBaseItem } from "@repo/util-plugin-sdk/dto/types/indexer-base-item.type";
import { IndexerData } from "@repo/util-plugin-sdk/dto/types/indexer-data.type";

import { Field, ID, ObjectType } from "type-graphql";

import { TmdbCollection } from "./tmdb-collection.type.ts";
import { TmdbNetwork } from "./tmdb-network.type.ts";
import { TmdbNextEpisode } from "./tmdb-next-episode.type.ts";
import { TmdbPersonRef } from "./tmdb-person-ref.type.ts";

import type { IndexerDataStatus } from "@repo/util-plugin-sdk/dto/enums/indexer-data-status.enum";
import type { MediaItemType } from "@repo/util-plugin-sdk/dto/enums/media-item-type.enum";
import type { Genre } from "@repo/util-plugin-sdk/dto/types/genre.type";
import type { ProductionCompany } from "@repo/util-plugin-sdk/dto/types/production-company.type";
import type { Ratings } from "@repo/util-plugin-sdk/dto/types/ratings.type";
import type { SpokenLanguage } from "@repo/util-plugin-sdk/dto/types/spoken-language.type";
import type { Duration } from "@repo/util-plugin-sdk/helpers/dates";
import type { ReadonlyKeysOf } from "type-fest";

/**
 * A movie or show from TMDB.
 *
 * The `id` is the ID Riven uses to request the item:
 * - Movies: the TMDB ID
 * - Shows: the TVDB ID, or a namespaced TMDB ID (`tmdb-<id>`) when TMDB has no TVDB ID.
 *   These shows are surfaced for visibility, but are not requestable.
 *
 * TMDB lookups must always use {@link TmdbIndexerData.tmdbId}.
 */
@ObjectType({ implements: [IndexerData, IndexerBaseItem] })
export class TmdbIndexerData
  extends IndexerBaseItem
  implements
    Omit<IndexerData, keyof IndexerBaseItem | ReadonlyKeysOf<IndexerData>>
{
  @Field(() => ID)
  public tmdbId!: string;

  @Field(() => ID, { nullable: true })
  public tvdbId?: string | null;

  @Field()
  public overview!: string;

  @Field(() => String, { nullable: true })
  public backdropUrl?: string | null;

  public logoUrl?: string | null;

  @Field(() => String, { nullable: true })
  public language?: string | null;

  @Field(() => Date, { nullable: true })
  public releaseDate?: Date | null;

  public genres!: Genre[];

  /**
   * TMDB may return genres as an array of integers
   * which must then be resolved to localised {@link Genre} objects.
   */
  public genreIds?: number[];

  public certification?: string | null;

  public voteAverage?: number | null;

  /**
   * The scores TMDB itself has. Riven adds the ones from other sources when
   * resolving `ratings`.
   */
  public ratings?: Ratings | null;

  public type!: Extract<MediaItemType, "movie" | "show">;

  public isRequestable!: boolean;

  public imdbId?: string | null;

  public rawRuntime!: Duration | null;

  public status!: IndexerDataStatus;

  public budget?: number | null;

  public revenue?: number | null;

  public homepage?: string | null;

  public spokenLanguages?: SpokenLanguage[] | null;

  public productionCompanies?: ProductionCompany[] | null;

  public originCountry?: string[] | null;

  @Field(() => String, {
    nullable: true,
    description:
      "The title in the language a movie or show was made in, in that language's own letters, when looked up on its own.",
  })
  public originalTitle?: string | null;

  @Field(() => TmdbCollection, {
    nullable: true,
    description:
      "The collection a movie is part of, when looked up on its own. Shows are never in one.",
  })
  public collection?: TmdbCollection | null;

  @Field(() => String, {
    nullable: true,
    description:
      "TMDB's status for a show, like Returning Series, Ended or Canceled, when looked up on its own. Movies have none.",
  })
  public showStatus?: string | null;

  @Field(() => Date, {
    nullable: true,
    description:
      "When a show's first episode aired, as midnight UTC on that day, so it shows as the same date anywhere. Movies have none.",
  })
  public firstAirDate?: Date | null;

  @Field(() => Date, {
    nullable: true,
    description:
      "When a show's latest episode aired, as midnight UTC on that day. Movies have none.",
  })
  public lastAirDate?: Date | null;

  @Field(() => TmdbNextEpisode, {
    nullable: true,
    description: "A show's next episode, when TMDB has one scheduled.",
  })
  public nextEpisode?: TmdbNextEpisode | null;

  @Field(() => [TmdbNetwork], {
    nullable: true,
    description:
      "The networks and services a show airs on, when looked up on its own. Movies have none.",
  })
  public networks?: TmdbNetwork[] | null;

  @Field(() => [TmdbPersonRef], {
    nullable: true,
    description:
      "The people who created a show, when looked up on its own. Movies have none.",
  })
  public createdBy?: TmdbPersonRef[] | null;
}
