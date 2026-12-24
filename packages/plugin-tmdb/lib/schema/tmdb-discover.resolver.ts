import { PluginDataSource } from "@repo/util-plugin-sdk";
import { TopLevelMediaItemType } from "@repo/util-plugin-sdk/dto/enums/top-level-media-item-type.enum";
import { DateTime } from "@repo/util-plugin-sdk/helpers/dates";

import {
  Arg,
  Authorized,
  FieldResolver,
  ID,
  Int,
  Query,
  Resolver,
  Root,
} from "type-graphql";

import { TmdbAPI } from "../datasource/tmdb.datasource.ts";
import { pluginConfig } from "../tmdb-plugin.config.ts";
import { pickGenreBackdrops } from "../utilities/pick-genre-backdrops.ts";
import { movieListItemToTmdbMovie } from "../utilities/to-tmdb-movie.ts";
import { showListItemsToTmdbShows } from "../utilities/to-tmdb-show.ts";
import { TmdbGenre } from "./types/tmdb-genre.type.ts";
import { TmdbIndexerData } from "./types/tmdb-indexer-data.type.ts";

/** Movies and shows to browse, for when there's nothing to search for. */
@Authorized()
@Resolver(() => TmdbGenre)
export class TmdbDiscoverResolver {
  @Query(() => [TmdbIndexerData], {
    description:
      "A page of movies or shows, the most popular first. Empty past the last page.",
  })
  public async tmdbDiscover(
    @Arg("type", () => TopLevelMediaItemType.enum) type: TopLevelMediaItemType,
    @Arg("isUpcoming", () => Boolean, {
      defaultValue: false,
      description: "Only those that haven't come out yet.",
    })
    isUpcoming: boolean,
    @Arg("genreId", () => ID, {
      nullable: true,
      description: "Only those in the genre with this TMDB ID.",
    })
    genreId: string | null,
    @Arg("page", () => Int, { defaultValue: 1 }) page: number,
    @PluginDataSource(pluginConfig.name, TmdbAPI) api: TmdbAPI,
  ): Promise<TmdbIndexerData[]> {
    const filters = {
      genreId,
      ...(isUpcoming && {
        releasedFrom: DateTime.now().plus({ days: 1 }).toFormat("yyyy-MM-dd"),
      }),
    };

    if (type === "show") {
      const { results: shows } = await api.discoverShows(filters, page);

      return showListItemsToTmdbShows(api, shows);
    }

    const { results: movies } = await api.discoverMovies(filters, page);

    return (movies ?? [])
      .map(movieListItemToTmdbMovie)
      .filter((movie) => movie !== null);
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
