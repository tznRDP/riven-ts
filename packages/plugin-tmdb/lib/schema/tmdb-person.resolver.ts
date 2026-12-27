import { PluginDataSource } from "@repo/util-plugin-sdk";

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
import {
  groupPersonCredits,
  personCreditsPageSize,
} from "../utilities/group-person-credits.ts";
import {
  creditsToTmdbItems,
  toTmdbPerson,
  toTmdbPersonSummaries,
} from "../utilities/to-tmdb-person.ts";
import { TmdbCreditRole } from "./enums/credit-role.enum.ts";
import { TmdbPersonCredit } from "./types/tmdb-person-credit.type.ts";
import { TmdbPersonSummary } from "./types/tmdb-person-summary.type.ts";
import { TmdbPerson } from "./types/tmdb-person.type.ts";

/**
 * People on TMDB, like actors and directors: their profile, and their
 * credits a page at a time. One lookup gives both, and its credits are
 * shared by every page.
 */
@Authorized()
@Resolver((_of) => TmdbPerson)
export class TmdbPersonResolver {
  @Query(() => TmdbPerson, {
    description: "A person on TMDB, like an actor or director, by TMDB ID.",
  })
  public async tmdbPerson(
    @Arg("id", () => ID) id: string,
    @PluginDataSource(pluginConfig.name, TmdbAPI) api: TmdbAPI,
  ): Promise<TmdbPerson> {
    return toTmdbPerson(await api.getPersonDetails(id));
  }

  @Query(() => [TmdbPersonSummary], {
    description:
      "A page of the people most looked at on TMDB these days. Empty past the last page.",
  })
  public async tmdbPopularPeople(
    @Arg("page", () => Int, { defaultValue: 1 }) page: number,
    @PluginDataSource(pluginConfig.name, TmdbAPI) api: TmdbAPI,
  ): Promise<TmdbPersonSummary[]> {
    const { results } = await api.getPopularPeople(page);

    return toTmdbPersonSummaries(results);
  }

  #creditsAs(person: TmdbPerson, role: TmdbCreditRole) {
    const { cast, crew } = person.details.combined_credits;

    return role === "cast"
      ? groupPersonCredits(cast, ({ character }) => character)
      : groupPersonCredits(crew, ({ job }) => job);
  }

  @FieldResolver(() => [TmdbPersonCredit], {
    description: `A page of ${personCreditsPageSize.toString()} of the person's credits in one role: once per movie or show, undated ones first as they're still to come, then the newest. Talk and news shows are left out.`,
  })
  public async credits(
    @Root() person: TmdbPerson,
    @Arg("role", () => TmdbCreditRole.enum) role: TmdbCreditRole,
    @Arg("page", () => Int, { defaultValue: 1 }) page: number,
    @PluginDataSource(pluginConfig.name, TmdbAPI) api: TmdbAPI,
  ): Promise<TmdbPersonCredit[]> {
    // A page before the first is the first, rather than one counted from the end
    const start = (Math.max(page, 1) - 1) * personCreditsPageSize;

    return creditsToTmdbItems(
      api,
      this.#creditsAs(person, role).slice(start, start + personCreditsPageSize),
    );
  }

  @FieldResolver(() => Int, {
    description:
      "How many movies and shows the person has credits for in one role.",
  })
  public creditCount(
    @Root() person: TmdbPerson,
    @Arg("role", () => TmdbCreditRole.enum) role: TmdbCreditRole,
  ): number {
    return this.#creditsAs(person, role).length;
  }
}
