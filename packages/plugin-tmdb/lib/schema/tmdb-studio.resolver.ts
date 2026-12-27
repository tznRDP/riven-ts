import { PluginDataSource } from "@repo/util-plugin-sdk";

import { Arg, Authorized, ID, Query, Resolver } from "type-graphql";

import { TmdbAPI } from "../datasource/tmdb.datasource.ts";
import { pluginConfig } from "../tmdb-plugin.config.ts";
import { toTmdbStudio } from "../utilities/to-tmdb-studio.ts";
import { wellKnownStudioIds } from "../utilities/well-known-studios.ts";
import { TmdbStudio } from "./types/tmdb-studio.type.ts";

/** Studios on TMDB. What they made is in `tmdbDiscover`, by their ID. */
@Authorized()
@Resolver(() => TmdbStudio)
export class TmdbStudioResolver {
  @Query(() => TmdbStudio, {
    description: "A studio on TMDB that makes movies or shows, by TMDB ID.",
  })
  public async tmdbStudio(
    @Arg("id", () => ID) id: string,
    @PluginDataSource(pluginConfig.name, TmdbAPI) api: TmdbAPI,
  ): Promise<TmdbStudio> {
    return toTmdbStudio(await api.getStudio(id));
  }

  @Query(() => [TmdbStudio], {
    description:
      "Studios most people know, from a set list, as TMDB has no list of popular ones.",
  })
  public async tmdbWellKnownStudios(
    @PluginDataSource(pluginConfig.name, TmdbAPI) api: TmdbAPI,
  ): Promise<TmdbStudio[]> {
    const lookups = await Promise.allSettled(
      wellKnownStudioIds.map((id) => api.getStudio(id)),
    );
    const studios = lookups.flatMap((lookup) =>
      lookup.status === "fulfilled" ? toTmdbStudio(lookup.value) : [],
    );

    // One that can't be looked up is left out, but with none at all TMDB can't be reached
    if (studios.length === 0) {
      throw new Error("No studios could be looked up.");
    }

    return studios;
  }
}
