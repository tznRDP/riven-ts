import { PluginDataSource } from "@repo/util-plugin-sdk";
import { CastMember } from "@repo/util-plugin-sdk/dto/types/cast-member.type";
import { Genre } from "@repo/util-plugin-sdk/dto/types/genre.type";
import { ItemImage } from "@repo/util-plugin-sdk/dto/types/item-image.type";
import { Trailer } from "@repo/util-plugin-sdk/dto/types/trailer.type";

import {
  Arg,
  FieldResolver,
  Float,
  Int,
  Resolver,
  Root,
  Authorized,
} from "type-graphql";

import { movieAdapter } from "../adapters/movie.adapter.ts";
import { showAdapter } from "../adapters/show.adapter.ts";
import { TmdbAPI } from "../datasource/tmdb.datasource.ts";
import { pluginConfig } from "../tmdb-plugin.config.ts";
import { resolveGenres } from "../utilities/resolve-genres.ts";
import { selectLogo } from "../utilities/select-logo.ts";
import { selectReleaseDates } from "../utilities/select-release-dates.ts";
import {
  isInLatinLetters,
  selectRomanisedTitle,
} from "../utilities/select-romanised-title.ts";
import { selectTrailer } from "../utilities/select-trailer.ts";
import { TmdbIndexerData } from "./types/tmdb-indexer-data.type.ts";
import { TmdbPersonRef } from "./types/tmdb-person-ref.type.ts";
import { TmdbReleaseDate } from "./types/tmdb-release-date.type.ts";

import type { TmdbMediaAdapter } from "../adapters/tmdb-media-adapter.ts";
import type { ResolverInterface } from "type-graphql";

const adapters = {
  movie: movieAdapter,
  show: showAdapter,
} satisfies Record<TmdbIndexerData["type"], TmdbMediaAdapter>;

@Authorized()
@Resolver((_of) => TmdbIndexerData)
export class TmdbIndexerDataResolver implements ResolverInterface<TmdbIndexerData> {
  #getAdapter(tmdbIndexerData: TmdbIndexerData) {
    return adapters[tmdbIndexerData.type];
  }

  @FieldResolver(() => [Genre], { name: "genres" })
  public async genres(
    @Root() tmdbIndexerData: TmdbIndexerData,
    @Arg("locale", { defaultValue: "en-US" }) locale: string,
    @PluginDataSource(pluginConfig.name, TmdbAPI) api: TmdbAPI,
  ): Promise<Genre[]> {
    return resolveGenres(
      api,
      this.#getAdapter(tmdbIndexerData).mediaType,
      tmdbIndexerData,
      locale,
    );
  }

  @FieldResolver(() => String, { nullable: true })
  public certification(
    @Root() tmdbIndexerData: TmdbIndexerData,
    @Arg("locale", { defaultValue: "en-US" }) locale: string,
    @PluginDataSource(pluginConfig.name, TmdbAPI) api: TmdbAPI,
  ): Promise<string | null> {
    return this.#getAdapter(tmdbIndexerData).getCertification(
      api,
      tmdbIndexerData,
      locale,
    );
  }

  @FieldResolver(() => [TmdbReleaseDate], {
    description:
      "When a movie comes out in cinemas, digitally, on disc and on TV: the earliest date of each, in the locale's country, or the US when that country has none. Always empty for shows.",
  })
  public async releaseDates(
    @Root() tmdbIndexerData: TmdbIndexerData,
    @Arg("locale", { defaultValue: "en-US" }) locale: string,
    @PluginDataSource(pluginConfig.name, TmdbAPI) api: TmdbAPI,
  ): Promise<TmdbReleaseDate[]> {
    if (tmdbIndexerData.type !== "movie") {
      return [];
    }

    const { results = [] } = await api.getReleaseDates(tmdbIndexerData.tmdbId);

    return selectReleaseDates(results, locale);
  }

  @FieldResolver(() => String, { nullable: true })
  public imdbId(
    @Root() tmdbIndexerData: TmdbIndexerData,
    @PluginDataSource(pluginConfig.name, TmdbAPI) api: TmdbAPI,
  ): Promise<string | null> {
    return this.#getAdapter(tmdbIndexerData).getImdbId(api, tmdbIndexerData);
  }

  @FieldResolver(() => String, {
    nullable: true,
    description:
      "The original title in Latin letters, like Gisaengchung for 기생충, when TMDB has one. Null when the original title is in Latin letters itself.",
  })
  public async romanisedOriginalTitle(
    @Root() tmdbIndexerData: TmdbIndexerData,
    @PluginDataSource(pluginConfig.name, TmdbAPI) api: TmdbAPI,
  ): Promise<string | null> {
    const { originalTitle } = tmdbIndexerData;

    if (!originalTitle || isInLatinLetters(originalTitle)) {
      return null;
    }

    return selectRomanisedTitle(
      await this.#getAdapter(tmdbIndexerData).getAlternativeTitles(
        api,
        tmdbIndexerData,
      ),
      tmdbIndexerData,
    );
  }

  @FieldResolver(() => Trailer, { nullable: true })
  public async trailer(
    @Root() tmdbIndexerData: TmdbIndexerData,
    @PluginDataSource(pluginConfig.name, TmdbAPI) api: TmdbAPI,
    @Arg("language", () => String, { nullable: true, defaultValue: "en-US" })
    language: string,
  ): Promise<Trailer | null> {
    const { results: videos } = await api.getLocalisedVideos(
      this.#getAdapter(tmdbIndexerData).mediaType,
      tmdbIndexerData.tmdbId,
      language,
    );

    return selectTrailer(videos, language);
  }

  @FieldResolver(() => [TmdbIndexerData], { nullable: true })
  public recommendations(
    @Root() tmdbIndexerData: TmdbIndexerData,
    @PluginDataSource(pluginConfig.name, TmdbAPI) api: TmdbAPI,
  ): Promise<TmdbIndexerData[] | null> {
    return this.#getAdapter(tmdbIndexerData).getRecommendations(
      api,
      tmdbIndexerData,
    );
  }

  @FieldResolver(() => [TmdbIndexerData], { nullable: true })
  public similarItems(
    @Root() tmdbIndexerData: TmdbIndexerData,
    @PluginDataSource(pluginConfig.name, TmdbAPI) api: TmdbAPI,
  ): Promise<TmdbIndexerData[] | null> {
    return this.#getAdapter(tmdbIndexerData).getSimilarItems(
      api,
      tmdbIndexerData,
    );
  }

  @FieldResolver(() => [TmdbPersonRef], {
    nullable: true,
    description: "Who directed a movie. Shows have creators instead.",
  })
  public async directors(
    @Root() tmdbIndexerData: TmdbIndexerData,
    @PluginDataSource(pluginConfig.name, TmdbAPI) api: TmdbAPI,
  ): Promise<TmdbPersonRef[] | null> {
    if (tmdbIndexerData.type !== "movie") {
      return null;
    }

    const { crew } = await api.getLocalisedCredits(
      tmdbIndexerData.tmdbId,
      "en-US",
    );

    return [
      ...new Map(
        crew
          .filter(({ job }) => job === "Director")
          .map(({ id, name }) => [id, { id: id.toString(), name }]),
      ).values(),
    ];
  }

  @FieldResolver(() => [CastMember], { nullable: true })
  public cast(
    @Root() tmdbIndexerData: TmdbIndexerData,
    @PluginDataSource(pluginConfig.name, TmdbAPI) api: TmdbAPI,
    @Arg("language", () => String, { defaultValue: "en-US" }) language: string,
  ): Promise<CastMember[] | null> {
    return this.#getAdapter(tmdbIndexerData).getCast(
      api,
      tmdbIndexerData,
      language,
    );
  }

  @FieldResolver(() => ItemImage, { nullable: true })
  public async logo(
    @Root() tmdbIndexerData: TmdbIndexerData,
    @Arg("width", () => Int, {
      defaultValue: null,
      nullable: true,
    })
    width: number | null,
    @Arg("aspectRatio", () => Float, {
      defaultValue: null,
      nullable: true,
    })
    aspectRatio: number | null,
    @Arg("language", () => String, { defaultValue: "en-US" }) language: string,
    @PluginDataSource(pluginConfig.name, TmdbAPI) api: TmdbAPI,
  ): Promise<ItemImage | null> {
    const { logos } = await api.getLocalisedImages(
      this.#getAdapter(tmdbIndexerData).mediaType,
      tmdbIndexerData.tmdbId,
      language,
    );

    return selectLogo(logos, { width, aspectRatio, language });
  }
}
