import { PluginDataSource } from "@repo/util-plugin-sdk";
import { TopLevelMediaItemType } from "@repo/util-plugin-sdk/dto/enums/top-level-media-item-type.enum";

import {
  Arg,
  Authorized,
  FieldResolver,
  Int,
  Query,
  Resolver,
  Root,
} from "type-graphql";

import { TmdbAPI } from "../datasource/tmdb.datasource.ts";
import { pluginConfig } from "../tmdb-plugin.config.ts";
import { pickGenreBackdrops } from "../utilities/pick-genre-backdrops.ts";
import { toDiscoverOptions } from "../utilities/to-discover-options.ts";
import { movieListItemToTmdbMovie } from "../utilities/to-tmdb-movie.ts";
import { showListItemsToTmdbShows } from "../utilities/to-tmdb-show.ts";
import { TmdbDiscoverFilters } from "./types/tmdb-discover-filters.input.ts";
import { TmdbGenre } from "./types/tmdb-genre.type.ts";
import { TmdbIndexerData } from "./types/tmdb-indexer-data.type.ts";

/** Movies and shows to browse, for when there's nothing to search for. */
@Authorized()
@Resolver(() => TmdbGenre)
export class TmdbDiscoverResolver {
  @Query(() => [TmdbIndexerData], {
    description:
      "A page of movies or shows, the most popular first unless they're sorted otherwise. Empty past the last page.",
  })
  public async tmdbDiscover(
    @Arg("type", () => TopLevelMediaItemType.enum) type: TopLevelMediaItemType,
    @Arg("filters", () => TmdbDiscoverFilters, { defaultValue: {} })
    filters: TmdbDiscoverFilters,
    @Arg("page", () => Int, { defaultValue: 1 }) page: number,
    @PluginDataSource(pluginConfig.name, TmdbAPI) api: TmdbAPI,
  ): Promise<TmdbIndexerData[]> {
    const options = toDiscoverOptions(filters);

    if (type === "show") {
      const { results: shows } = await api.discoverShows(options, page);

      return showListItemsToTmdbShows(api, shows);
    }

    const { results: movies } = await api.discoverMovies(options, page);

    return (movies ?? [])
      .map(movieListItemToTmdbMovie)
      .filter((movie) => movie !== null);
  }

  @Query(() => Int, {
    description:
      "How many movies or shows `tmdbDiscover` has in all with the same filters.",
  })
  public async tmdbDiscoverTotal(
    @Arg("type", () => TopLevelMediaItemType.enum) type: TopLevelMediaItemType,
    @Arg("filters", () => TmdbDiscoverFilters, { defaultValue: {} })
    filters: TmdbDiscoverFilters,
    @PluginDataSource(pluginConfig.name, TmdbAPI) api: TmdbAPI,
  ): Promise<number> {
    const options = toDiscoverOptions(filters);
    const { total_results: total } =
      type === "show"
        ? await api.discoverShows(options, 1)
        : await api.discoverMovies(options, 1);

    return total ?? 0;
  }

  @Query(() => [TmdbGenre], {
    description: "The genres TMDB has for movies or for shows.",
  })
  public async tmdbGenres(
    @Arg("type", () => TopLevelMediaItemType.enum) type: TopLevelMediaItemType,
    @Arg("locale", { defaultValue: "en-US" }) locale: string,
    @PluginDataSource(pluginConfig.name, TmdbAPI) api: TmdbAPI,
  ): Promise<TmdbGenre[]> {
    const genres = await api.getLocalisedGenres(
      type === "movie" ? "movie" : "tv",
      locale,
    );
    const picked: { urls?: ReturnType<typeof pickGenreBackdrops> } = {};

    const getBackdropUrls = async () => {
      picked.urls ??= pickGenreBackdrops(
        api,
        type,
        genres.map(({ id }) => id),
      );

      return picked.urls;
    };

    return genres.map((genre) =>
      Object.assign(new TmdbGenre(), genre, { getBackdropUrls }),
    );
  }

  @FieldResolver(() => String, {
    nullable: true,
    description:
      "The backdrop of one of the genre's most popular movies or shows, a different one for each genre.",
  })
  public async backdropUrl(@Root() genre: TmdbGenre): Promise<string | null> {
    const backdropUrls = await genre.getBackdropUrls();

    return backdropUrls.get(genre.id) ?? null;
  }
}
