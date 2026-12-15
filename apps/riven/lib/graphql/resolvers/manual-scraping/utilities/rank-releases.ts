import { ShowLikeMediaItem } from "@repo/util-plugin-sdk/dto/entities";
import { GarbageTorrentError } from "@repo/util-rank-torrent-name";

import { getRankingEngine } from "#ranking/ranking-engine.ts";
import { getRuntimeSettings } from "#utilities/runtime-settings.ts";
import { coreEnvironment } from "#utilities/settings.ts";

import type { services } from "#database/database.ts";
import type { MediaItem, Stream } from "@repo/util-plugin-sdk/dto/entities";

export interface ReleaseRank {
  /** The release's rank, or `null` when the ranking filters it out */
  rank: number | null;
  /** Why the ranking filters it out */
  filteredReason: string | null;
}

/**
 * Ranks a media item's releases with the selected ranking profile, the way
 * Riven ranks them when it picks one itself.
 */
export async function rankReleases(
  streams: Stream[],
  mediaItem: MediaItem,
  { rankingProfileService, settingsService }: typeof services,
) {
  const rtn = await getRankingEngine({
    rankingProfileService,
    settingsService,
    environment: coreEnvironment,
  });
  const { title, aliases } =
    mediaItem instanceof ShowLikeMediaItem
      ? await mediaItem.getShow()
      : mediaItem;
  const wantsDubbedOnly =
    mediaItem.isAnime && getRuntimeSettings().general.scraping.dubbedAnimeOnly;

  return new Map(
    streams.map(({ infoHash, parsedData }): [string, ReleaseRank] => {
      if (wantsDubbedOnly && !parsedData.dubbed) {
        return [
          infoHash,
          {
            rank: null,
            filteredReason: "Not dubbed, and only dubbed anime is wanted",
          },
        ];
      }

      try {
        const { rank } = rtn.rankTorrent(
          parsedData.rawTitle,
          infoHash,
          title,
          aliases ?? {},
        );

        return [infoHash, { rank, filteredReason: null }];
      } catch (error) {
        if (!(error instanceof GarbageTorrentError)) {
          return [
            infoHash,
            {
              rank: null,
              filteredReason: `Couldn't be ranked: ${String(error)}`,
            },
          ];
        }

        const prefix = `Garbage torrent detected for "${parsedData.rawTitle}": `;

        return [
          infoHash,
          {
            rank: null,
            filteredReason: error.message.startsWith(prefix)
              ? error.message.slice(prefix.length)
              : error.message,
          },
        ];
      }
    }),
  );
}
