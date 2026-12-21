import { parseFilePath } from "@repo/util-rank-torrent-name";

import { gql } from "@apollo/client";
import chalk from "chalk";
import assert, { AssertionError } from "node:assert";

import { client } from "#graphql/apollo-client.ts";
import { MatchedFile } from "#message-queue/flows/process-media-item/steps/download/steps/find-valid-torrent/find-valid-torrent.schema.ts";
import { logger } from "#utilities/logger/logger.ts";
import { getRuntimeSettings } from "#utilities/runtime-settings.ts";

import type { MapItemsToFilesSandboxedJob } from "#message-queue/sandboxed-jobs/jobs/map-items-to-files/map-items-to-files.schema.ts";
import type {
  GetValidateTorrentFilesEpisodeQuery,
  GetValidateTorrentFilesEpisodeQueryVariables,
  GetValidateTorrentFilesItemQuery,
  GetValidateTorrentFilesItemQueryVariables,
} from "./validate-torrent-files.typegen.ts";
import type { TypedDocumentNode } from "@apollo/client";
import type { UUID } from "node:crypto";

export class InvalidTorrentError extends Error {
  public override name = "InvalidTorrentError";
}

/**
 * Calculates the average bitrate of a file in kbps.
 *
 * @param fileSize The file size in bytes
 * @param runtime The runtime in minutes
 */
function calculateAverageBitrate(fileSize: number, runtime: number) {
  return (fileSize * 8) / (runtime * 60) / 1000;
}

const GET_VALIDATE_TORRENT_FILES_ITEM_QUERY: TypedDocumentNode<
  GetValidateTorrentFilesItemQuery,
  GetValidateTorrentFilesItemQueryVariables
> = gql`
  query GetValidateTorrentFilesItem($id: ID!) {
    mediaItemById(id: $id) {
      ... on MediaItem {
        fullTitle
        type
        expectedFileCount
      }

      ... on ShowLikeMediaItem {
        tvdbId
      }

      ... on Movie {
        runtime
      }

      ... on Episode {
        runtime
        lookupKeys
        number
        season {
          number
        }
      }

      ... on Season {
        number
        episodes {
          lookupKeys
        }
      }

      ... on Show {
        status
        seasons {
          totalEpisodes
          episodes {
            lookupKeys
          }
        }
      }
    }
  }
`;

const GET_VALIDATE_TORRENT_FILES_EPISODE_QUERY: TypedDocumentNode<
  GetValidateTorrentFilesEpisodeQuery,
  GetValidateTorrentFilesEpisodeQueryVariables
> = gql`
  query GetValidateTorrentFilesEpisode(
    $tvdbId: String!
    $episodeNumber: Int!
    $seasonNumber: Int
  ) {
    episode(
      tvdbId: $tvdbId
      episodeNumber: $episodeNumber
      seasonNumber: $seasonNumber
    ) {
      id
      number
      season {
        number
      }
      runtime
    }
  }
`;

type ValidateTorrentFilesItem = NonNullable<
  GetValidateTorrentFilesItemQuery["mediaItemById"]
>;

type ShowLikeValidateTorrentFilesItem = Extract<
  ValidateTorrentFilesItem,
  { __typename: "Episode" | "Season" | "Show" }
>;

type TorrentFile = MapItemsToFilesSandboxedJob["output"]["movies"][string];

function logFileValidationFailure(file: TorrentFile, error: unknown) {
  const errorMessage = error instanceof Error ? error.message : String(error);

  logger.debug(
    `File ${chalk.bold(file.name)} failed validation: ${errorMessage}`,
  );
}

function getValidMovieFiles(
  item: Extract<ValidateTorrentFilesItem, { __typename: "Movie" }>,
  itemId: UUID,
  groupMap: Map<string, TorrentFile>,
  isCacheCheck: boolean,
  isManualScrape: boolean,
): MatchedFile[] {
  const { scraping } = getRuntimeSettings().general;
  const files = groupMap
    .values()
    .toArray()
    .toSorted((a, b) => b.size - a.size);

  for (const file of files) {
    try {
      const parseData = parseFilePath(file.path);

      assert.ok(parseData.type === "movie", "File must be a movie");

      if (
        !isManualScrape &&
        item.runtime &&
        (scraping.minimumAverageBitrateMovies ||
          scraping.maximumAverageBitrateMovies)
      ) {
        const bitrate = calculateAverageBitrate(file.size, item.runtime);

        if (scraping.minimumAverageBitrateMovies) {
          // TODO: If this assertion fails, we can probably skip checking all other files.
          // Average bitrate is proportional to the file size, and the files are ordered by size.
          assert.ok(
            bitrate >= scraping.minimumAverageBitrateMovies,
            `File bitrate is ${bitrate.toString()}, under the configured minimum bitrate of ${scraping.minimumAverageBitrateMovies.toString()} for movies`,
          );
        }

        if (scraping.maximumAverageBitrateMovies) {
          assert.ok(
            bitrate <= scraping.maximumAverageBitrateMovies,
            `File bitrate is ${bitrate.toString()}, over the configured maximum bitrate of ${scraping.maximumAverageBitrateMovies.toString()} for movies`,
          );
        }
      }

      return [
        MatchedFile.parse({
          ...file,
          matchedMediaItemId: itemId,
          isCachedFile: isCacheCheck,
        }),
      ];
    } catch (error) {
      logFileValidationFailure(file, error);
    }
  }

  return [];
}

function getLookupKeys(item: ShowLikeValidateTorrentFilesItem) {
  switch (item.__typename) {
    case "Episode": {
      return item.lookupKeys;
    }
    case "Season": {
      return item.episodes.flatMap((episode) => episode.lookupKeys);
    }
    case "Show": {
      return item.seasons.flatMap((season) =>
        season.episodes.flatMap((episode) => episode.lookupKeys),
      );
    }
  }
}

/**
 * The episode a lookup key points at: `8:23` for season 8's episode 23, or
 * `abs:185` for the episode numbered 185 counting from the show's start.
 */
function parseLookupKey(lookupKey: string) {
  const [, episode = ""] = lookupKey.split(":");

  return { episodeNumber: Number(episode) };
}

/**
 * Validates that a file corresponds to the expected episode of the item.
 *
 * @returns The ID of the episode that the file matches
 */
async function getMatchedEpisodeId(
  item: ShowLikeValidateTorrentFilesItem,
  file: TorrentFile,
  lookupKey: string,
  isManualScrape: boolean,
) {
  const { scraping } = getRuntimeSettings().general;
  const parseData = parseFilePath(file.path);

  assert.ok(
    parseData.type === "show",
    "Expected an episode, but found a movie",
  );

  assert.ok(
    parseData.episodes[0] != null,
    "File must have at least one episode number",
  );

  // A double episode's file is found under each of its episodes, and goes
  // to the one looked up; any other file goes to the episode it's named for
  const { episodeNumber: lookedUpEpisode } = parseLookupKey(lookupKey);
  const episodeNumber =
    parseData.episodes.length > 1 &&
    parseData.episodes.includes(lookedUpEpisode)
      ? lookedUpEpisode
      : parseData.episodes[0];

  const episodeResult = await client.query({
    query: GET_VALIDATE_TORRENT_FILES_EPISODE_QUERY,
    variables: {
      tvdbId: item.tvdbId,
      episodeNumber,
      seasonNumber: parseData.seasons[0] ?? null,
    },
  });

  assert.ok(
    episodeResult.data?.episode,
    `File must correspond to a valid episode in ${item.fullTitle}`,
  );

  const { episode } = episodeResult.data;

  if (item.__typename === "Season") {
    assert.ok(
      episode.season.number === item.number,
      `File must correspond to a valid episode in ${item.fullTitle}`,
    );
  }

  if (item.__typename === "Episode") {
    assert.ok(
      episode.number === item.number &&
        episode.season.number === item.season.number,
      `Incorrect episode for ${item.fullTitle}`,
    );
  }

  if (
    !isManualScrape &&
    episode.runtime &&
    (scraping.minimumAverageBitrateEpisodes ||
      scraping.maximumAverageBitrateEpisodes)
  ) {
    const bitrate = calculateAverageBitrate(file.size, episode.runtime);

    if (scraping.minimumAverageBitrateEpisodes) {
      assert.ok(
        bitrate >= scraping.minimumAverageBitrateEpisodes,
        `File bitrate is ${bitrate.toString()}, under the configured minimum bitrate of ${scraping.minimumAverageBitrateEpisodes.toString()} for episodes`,
      );
    }

    if (scraping.maximumAverageBitrateEpisodes) {
      assert.ok(
        bitrate <= scraping.maximumAverageBitrateEpisodes,
        `File bitrate is ${bitrate.toString()}, over the configured maximum bitrate of ${scraping.maximumAverageBitrateEpisodes.toString()} for episodes`,
      );
    }
  }

  return episode.id;
}

async function getValidEpisodeFiles(
  item: ShowLikeValidateTorrentFilesItem,
  groupMap: Map<string, TorrentFile>,
  isCacheCheck: boolean,
  isManualScrape: boolean,
) {
  const validFiles: MatchedFile[] = [];
  const fileSource = isCacheCheck ? "cached files" : "torrent files";

  for (const lookupKey of getLookupKeys(item)) {
    const file = groupMap.get(lookupKey);

    if (!file) {
      continue;
    }

    logger.debug(
      `Found match in ${fileSource}: ${chalk.bold(file.name)} for item ${chalk.bold(item.fullTitle)} using lookup key '${chalk.bold(lookupKey)}'`,
    );

    try {
      const matchedEpisodeId = await getMatchedEpisodeId(
        item,
        file,
        lookupKey,
        isManualScrape,
      );

      validFiles.push(
        MatchedFile.parse({
          ...file,
          matchedMediaItemId: matchedEpisodeId,
          isCachedFile: isCacheCheck,
        }),
      );
    } catch (error) {
      logFileValidationFailure(file, error);
    }
  }

  return validFiles;
}

/**
 * For a release picked by hand for a movie or an episode, when none of its
 * files is named like one: its biggest video file, if it's a movie, or its
 * only one, if it's an episode.
 */
function getFallbackFile(
  item: ValidateTorrentFilesItem,
  itemId: UUID,
  { episodes, movies }: MapItemsToFilesSandboxedJob["output"],
  isCacheCheck: boolean,
): MatchedFile[] {
  const files = [...Object.values(movies), ...Object.values(episodes)];
  const [biggestFile] = files.toSorted((a, b) => b.size - a.size);

  if (
    !biggestFile ||
    (item.__typename === "Episode" && files.length > 1) ||
    (item.__typename !== "Movie" && item.__typename !== "Episode")
  ) {
    return [];
  }

  const matchedFile = MatchedFile.safeParse({
    ...biggestFile,
    matchedMediaItemId: itemId,
    isCachedFile: isCacheCheck,
  });

  if (!matchedFile.success) {
    logFileValidationFailure(biggestFile, matchedFile.error);

    return [];
  }

  return [matchedFile.data];
}

export const validateTorrentFiles = async (
  itemId: UUID,
  infoHash: string,
  { episodes, movies }: MapItemsToFilesSandboxedJob["output"],
  isCacheCheck: boolean,
  /**
   * Whether the release was picked by hand. Its files are used whether or
   * not there are enough of them or their bitrate is within the limits, and
   * a movie or an episode falls back to its biggest or only video file.
   */
  isManualScrape = false,
): Promise<MatchedFile[]> => {
  try {
    const itemResult = await client.query({
      query: GET_VALIDATE_TORRENT_FILES_ITEM_QUERY,
      variables: { id: itemId },
    });

    if (!itemResult.data?.mediaItemById) {
      throw new Error(`Media item with ID ${itemId} not found`);
    }

    const item = itemResult.data.mediaItemById;
    const isMovie = item.__typename === "Movie";

    logger.verbose(
      `Validating torrent files for item ${chalk.bold(item.fullTitle)}: ${chalk.bold(infoHash)}`,
    );

    const groupMap = new Map(Object.entries(isMovie ? movies : episodes));

    const itemTypeLabel =
      item.type.slice(0, 1).toUpperCase() + item.type.slice(1);
    const fileTypeLabel = isMovie ? "movies" : "episodes";

    if (isManualScrape) {
      const matchedFiles =
        item.__typename === "Movie"
          ? getValidMovieFiles(item, itemId, groupMap, isCacheCheck, true)
          : await getValidEpisodeFiles(item, groupMap, isCacheCheck, true);
      const validFiles =
        matchedFiles.length > 0
          ? matchedFiles
          : getFallbackFile(item, itemId, { episodes, movies }, isCacheCheck);

      assert.ok(
        validFiles.length > 0,
        `None of the release's video files could be matched to ${item.fullTitle}`,
      );

      return validFiles;
    }

    assert.ok(
      groupMap.size >= item.expectedFileCount,
      `${itemTypeLabel} torrent must have at least ${item.expectedFileCount.toString()} ${fileTypeLabel}, but has ${groupMap.size.toString()}`,
    );

    const validFiles =
      item.__typename === "Movie"
        ? getValidMovieFiles(item, itemId, groupMap, isCacheCheck, false)
        : await getValidEpisodeFiles(item, groupMap, isCacheCheck, false);

    assert.ok(
      item.expectedFileCount <= validFiles.length,
      `Expected at least ${item.expectedFileCount.toString()} valid files, but found ${validFiles.length.toString()}`,
    );

    return validFiles;
  } catch (error) {
    logger.verbose(`Torrent files are invalid for ${chalk.bold(infoHash)}`);

    if (error instanceof AssertionError) {
      throw new InvalidTorrentError(error.message);
    }

    throw error;
  }
};
