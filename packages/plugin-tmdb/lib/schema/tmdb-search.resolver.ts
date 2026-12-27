import { PluginDataSource } from "@repo/util-plugin-sdk";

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
import { toTmdbPersonSummaries } from "../utilities/to-tmdb-person.ts";
import { toTmdbStudio } from "../utilities/to-tmdb-studio.ts";
import { TmdbSearchType } from "./enums/search-type.enum.ts";
import { TmdbPersonSummary } from "./types/tmdb-person-summary.type.ts";
import { TmdbRankedPerson } from "./types/tmdb-ranked-person.type.ts";
import { TmdbSearch } from "./types/tmdb-search.type.ts";
import { TmdbStudio } from "./types/tmdb-studio.type.ts";

/**
 * What a search of TMDB has that Riven's own `search`, which only knows movies
 * and shows, doesn't return. Both ask TMDB the same things, so what one looked
 * up is still cached for the other.
 */
@Authorized()
@Resolver(() => TmdbSearch)
export class TmdbSearchResolver {
  @Query(() => TmdbSearch, {
    description:
      "Search TMDB for what `search` doesn't return: people, studios and how many results there are.",
  })
  public tmdbSearch(@Arg("query") query: string): TmdbSearch {
    return { query };
  }

  @FieldResolver(() => [TmdbPersonSummary], {
    description:
      "A page of the people found, the best matches first. Empty past the last page.",
  })
  public async people(
    @Root() { query }: TmdbSearch,
    @Arg("page", () => Int, { defaultValue: 1 }) page: number,
    @PluginDataSource(pluginConfig.name, TmdbAPI) api: TmdbAPI,
  ): Promise<TmdbPersonSummary[]> {
    const { results } = await api.searchPeople(query, page);

    return toTmdbPersonSummaries(results);
  }

  @FieldResolver(() => [TmdbRankedPerson], {
    description:
      "The people on a page of a search of everything, for putting them back where TMDB has them among the movies and shows on that page of `search`.",
  })
  public async peopleAmongTitles(
    @Root() { query }: TmdbSearch,
    @Arg("page", () => Int, { defaultValue: 1 }) page: number,
    @PluginDataSource(pluginConfig.name, TmdbAPI) api: TmdbAPI,
  ): Promise<TmdbRankedPerson[]> {
    const { results } = await api.searchMulti(query, page);

    return results
      .filter((result) => result.media_type !== "person" || !result.adult)
      .flatMap((result, position) =>
        result.media_type === "person"
          ? toTmdbPersonSummaries([result]).map((person) => ({
              position,
              person,
            }))
          : [],
      );
  }

  @FieldResolver(() => [TmdbStudio], {
    description:
      "A page of the studios found, those with a logo first, as those are the ones people know. Empty past the last page.",
  })
  public async studios(
    @Root() { query }: TmdbSearch,
    @Arg("page", () => Int, { defaultValue: 1 }) page: number,
    @PluginDataSource(pluginConfig.name, TmdbAPI) api: TmdbAPI,
  ): Promise<TmdbStudio[]> {
    const { results } = await api.searchStudios(query, page);
    const studios = results.map(toTmdbStudio);

    return [
      ...studios.filter(({ logoUrl }) => logoUrl),
      ...studios.filter(({ logoUrl }) => !logoUrl),
    ];
  }

  @FieldResolver(() => Int, { description: "How many results TMDB has." })
  public async total(
    @Root() { query }: TmdbSearch,
    @Arg("type", () => TmdbSearchType.enum, { defaultValue: "all" })
    type: TmdbSearchType,
    @PluginDataSource(pluginConfig.name, TmdbAPI) api: TmdbAPI,
  ): Promise<number> {
    const firstPages = {
      all: () => api.searchMulti(query, 1),
      movie: () => api.searchMovies(query, 1),
      show: () => api.searchShows(query, 1),
      person: () => api.searchPeople(query, 1),
      studio: () => api.searchStudios(query, 1),
    } as const satisfies Record<TmdbSearchType, unknown>;
    const { total_results: total } = await firstPages[type]();

    return total ?? 0;
  }
}
