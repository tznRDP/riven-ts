import path from "node:path";

import { services } from "#database/database.ts";
import { InvalidTorrentError } from "#message-queue/sandboxed-jobs/jobs/validate-torrent-files/utilities/validate-torrent-files.ts";
import { formatEpisodePosition } from "#utilities/format-episode-position.ts";

import { MatchedFile } from "../find-valid-torrent.schema.ts";

import type { ManualMappedFile } from "../find-valid-torrent.schema.ts";
import type { MediaItem } from "@repo/util-plugin-sdk/dto/entities";
import type { DebridFile } from "@repo/util-plugin-sdk/schemas/torrents/debrid-file";

/**
 * Finds a release's file by the path it was mapped by, or, should a
 * downloader give the path differently once it's downloaded, by its name, if
 * no other file has it.
 */
function getFileFinder(files: DebridFile[]) {
  const filesByPath = new Map(files.map((file) => [file.path, file]));
  const filesByName = Map.groupBy(files, ({ name }) => name);

  return (filePath: string) => {
    const [fileWithName, ...others] =
      filesByName.get(path.posix.basename(filePath)) ?? [];

    return (
      filesByPath.get(filePath) ??
      (others.length === 0 ? fileWithName : undefined)
    );
  };
}

/**
 * Matches a release's files to episodes as they were mapped by hand in
 * Manual Scrape's Files step, instead of working it out from their names. A
 * file can go to more than one episode, like a double episode does.
 *
 * @throws {InvalidTorrentError} If a mapped file isn't in the release, an episode isn't one the item covers, or one gets two files
 */
export async function matchManualFiles(
  item: MediaItem,
  files: DebridFile[],
  mapping: ManualMappedFile[],
  isCachedFiles: boolean,
): Promise<MatchedFile[]> {
  const episodes = await services.mediaItemService.getManualScrapeEpisodes(
    item.id,
  );
  const episodesByPosition = new Map(
    episodes.map((episode) => [
      formatEpisodePosition(
        episode.season.getProperty("number"),
        episode.number,
      ),
      episode,
    ]),
  );
  const findFile = getFileFinder(files);
  const mappedPositions = new Set<string>();

  return mapping.flatMap(({ path: filePath, seasonNumber, episodeNumbers }) => {
    const file = findFile(filePath);

    if (!file) {
      throw new InvalidTorrentError(`The release has no file ${filePath}`);
    }

    return episodeNumbers.map((episodeNumber) => {
      const position = formatEpisodePosition(seasonNumber, episodeNumber);
      const episode = episodesByPosition.get(position);

      if (!episode) {
        throw new InvalidTorrentError(
          `${position} isn't part of ${item.fullTitle}`,
        );
      }

      if (mappedPositions.has(position)) {
        throw new InvalidTorrentError(`${position} was given two files`);
      }

      mappedPositions.add(position);

      return MatchedFile.parse({
        ...file,
        matchedMediaItemId: episode.id,
        isCachedFile: isCachedFiles,
      });
    });
  });
}
