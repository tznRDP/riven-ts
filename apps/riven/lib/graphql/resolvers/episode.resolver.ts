import { TvdbAPI, plugin as tvdbPlugin } from "@repo/plugin-tvdb";
import { Episode, Season } from "@repo/util-plugin-sdk/dto/entities";
import { EpisodeFinaleType } from "@repo/util-plugin-sdk/dto/enums/episode-finale-type.enum";

import {
  Arg,
  Authorized,
  Ctx,
  FieldResolver,
  Int,
  Query,
  Resolver,
  Root,
} from "type-graphql";

import { CoreContext } from "#graphql/decorators/core-context.ts";
import { lookUp } from "#graphql/utilities/look-up.ts";

import type { ApolloServerContext } from "#graphql/context.ts";

@Authorized()
@Resolver(() => Episode)
export class EpisodeResolver {
  @Query(() => Episode, {
    description:
      "Fetches an episode by its TVDB ID, season number, and episode number. If season number is not provided, it will lookup using absolute episode numbering.",
    nullable: true,
  })
  public async episode(
    @CoreContext() { em }: CoreContext,
    @Arg("tvdbId", () => String) tvdbId: string,
    @Arg("episodeNumber", () => Int) episodeNumber: number,
    @Arg("seasonNumber", () => Int, { nullable: true })
    seasonNumber: number | null,
  ) {
    return em
      .getRepository(Episode)
      .findAbsoluteEpisode(tvdbId, episodeNumber, seasonNumber);
  }

  @FieldResolver(() => Season)
  public async season(@Root() episode: Episode) {
    return episode.season.loadOrFail();
  }

  @FieldResolver(() => Int)
  public seasonNumber(@Root() episode: Episode) {
    return episode.season.loadProperty("number");
  }

  @FieldResolver(() => [String])
  public async lookupKeys(@Root() episode: Episode) {
    const seasonNumber = await episode.season.loadProperty("number");

    return [
      `abs:${episode.absoluteNumber.toString()}`,
      `${seasonNumber.toString()}:${episode.number.toString()}`,
    ];
  }

  @FieldResolver(() => Int)
  public expectedFileCount(@Root() episode: Episode) {
    return episode.getExpectedFileCount();
  }

  @FieldResolver(() => Int)
  public async show(@Root() episode: Episode) {
    return episode.show.loadOrFail();
  }

  @FieldResolver(() => EpisodeFinaleType.enum, {
    description:
      "What the episode is the last one of: its season or the whole series. Null when it's neither, or when TVDB doesn't say.",
    nullable: true,
  })
  public async finaleType(
    @Root() episode: Episode,
    @Ctx() context: ApolloServerContext,
  ): Promise<EpisodeFinaleType | null> {
    const tvdb = context.plugins.get(tvdbPlugin.name)?.dataSources.get(TvdbAPI);

    if (!tvdb || episode.isSpecial) {
      return null;
    }

    const season = await episode.season.loadOrFail();
    const laterEpisodeCount = await season.episodes.loadCount({
      where: { number: { $gt: episode.number } },
    });

    // Only the last one there is can be a finale, so TVDB isn't asked about the others
    if (laterEpisodeCount > 0) {
      return null;
    }

    return lookUp(
      tvdb.getFinaleType(episode.tvdbId, season.number, episode.number),
      `finale type of ${episode.fullTitle}`,
      context,
    );
  }
}
