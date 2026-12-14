import { PluginDataSource } from "@repo/util-plugin-sdk";

import { Authorized, FieldResolver, Resolver, Root } from "type-graphql";

import { TmdbAPI } from "../datasource/tmdb.datasource.ts";
import { pluginConfig } from "../tmdb-plugin.config.ts";
import { movieListItemToTmdbMovie } from "../utilities/to-tmdb-movie.ts";
import { TmdbCollection } from "./types/tmdb-collection.type.ts";
import { TmdbIndexerData } from "./types/tmdb-indexer-data.type.ts";

/** Movies without a release date yet sort after every dated one. */
const releaseTime = ({ releaseDate }: TmdbIndexerData) =>
  releaseDate?.getTime() ?? Number.POSITIVE_INFINITY;

/**
 * The parts of a collection that come from its own TMDB lookup.
 * `tmdbCollection` passes along the lookup it made. A movie's collection
 * looks itself up once: Riven shares a lookup that's still in flight.
 */
@Authorized()
@Resolver((_of) => TmdbCollection)
export class TmdbCollectionResolver {
  #lookUp(collection: TmdbCollection, api: TmdbAPI) {
    return collection.details ?? api.getCollectionDetails(collection.id);
  }

  @FieldResolver(() => String, { nullable: true })
  public async overview(
    @Root() collection: TmdbCollection,
    @PluginDataSource(pluginConfig.name, TmdbAPI) api: TmdbAPI,
  ): Promise<string | null> {
    const { overview } = await this.#lookUp(collection, api);

    // TMDB sends an empty overview when it has none
    return overview === "" ? null : (overview ?? null);
  }

  @FieldResolver(() => [TmdbIndexerData], {
    description:
      "The movies in the collection, oldest first. Ones without a release date yet come last.",
  })
  public async movies(
    @Root() collection: TmdbCollection,
    @PluginDataSource(pluginConfig.name, TmdbAPI) api: TmdbAPI,
  ): Promise<TmdbIndexerData[]> {
    const { parts } = await this.#lookUp(collection, api);

    return parts
      .map(movieListItemToTmdbMovie)
      .filter((movie) => movie !== null)
      .toSorted((a, b) => releaseTime(a) - releaseTime(b));
  }
}
