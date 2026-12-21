import { parseFilePath } from "@repo/util-rank-torrent-name";

import path from "node:path";

import { VALID_FILE_EXTENSIONS } from "#message-queue/sandboxed-jobs/jobs/map-items-to-files/utilities/map-items-to-files.ts";

import type { ManualScrapeFile } from "../types/manual-scrape-files.type.ts";
import type { DebridFile } from "@repo/util-plugin-sdk/schemas/torrents/debrid-file";

/** An episode a manual scrape can give a file to */
export interface MappableEpisode {
  seasonNumber: number;
  number: number;
  absoluteNumber: number;
}

type FileEpisodes = Pick<ManualScrapeFile, "seasonNumber" | "episodeNumbers">;

const unmapped: FileEpisodes = { seasonNumber: null, episodeNumbers: [] };

/**
 * The episodes a file goes to, by its name: by season and episode numbers,
 * two or more for a double episode, or by absolute numbers, like
 * `Anime - 013.mkv`, each going to the episode with that number. Only the
 * episodes given count.
 */
function mapFile(
  file: DebridFile,
  positions: Set<string>,
  episodesByAbsoluteNumber: Map<number, MappableEpisode>,
): FileEpisodes {
  const parseData = parseFilePath(file.path);

  if (parseData.type !== "show" || parseData.episodes.length === 0) {
    return unmapped;
  }

  const [seasonNumber] = parseData.seasons;

  if (seasonNumber !== undefined) {
    const episodeNumbers = parseData.episodes.filter((episodeNumber) =>
      positions.has(`${seasonNumber.toString()}:${episodeNumber.toString()}`),
    );

    return episodeNumbers.length > 0
      ? { seasonNumber, episodeNumbers }
      : unmapped;
  }

  const episodes = parseData.episodes
    .map((absoluteNumber) => episodesByAbsoluteNumber.get(absoluteNumber))
    .filter((episode) => episode !== undefined);
  const [firstEpisode] = episodes;

  if (!firstEpisode) {
    return unmapped;
  }

  return {
    seasonNumber: firstEpisode.seasonNumber,
    episodeNumbers: episodes
      .filter(
        ({ seasonNumber: episodeSeason }) =>
          episodeSeason === firstEpisode.seasonNumber,
      )
      .map(({ number }) => number),
  };
}

/** Mapped files first, in episode order, then the rest by path */
function compareFiles(a: ManualScrapeFile, b: ManualScrapeFile) {
  if (a.seasonNumber === null || b.seasonNumber === null) {
    if (a.seasonNumber !== b.seasonNumber) {
      return a.seasonNumber === null ? 1 : -1;
    }

    return a.path.localeCompare(b.path);
  }

  return (
    a.seasonNumber - b.seasonNumber ||
    (a.episodeNumbers[0] ?? 0) - (b.episodeNumbers[0] ?? 0) ||
    a.path.localeCompare(b.path)
  );
}

/**
 * Leaves a file unmapped when a bigger one already goes to one of its
 * episodes, like a sample does next to the episode it's cut from.
 */
function unmapSmallerDuplicates(files: ManualScrapeFile[]) {
  const claimedPositions = new Set<string>();

  for (const file of files.toSorted((a, b) => b.size - a.size)) {
    const { seasonNumber } = file;

    if (seasonNumber === null) {
      continue;
    }

    const positions = file.episodeNumbers.map(
      (episodeNumber) =>
        `${seasonNumber.toString()}:${episodeNumber.toString()}`,
    );

    if (positions.some((position) => claimedPositions.has(position))) {
      file.seasonNumber = null;
      file.episodeNumbers = [];

      continue;
    }

    for (const position of positions) {
      claimedPositions.add(position);
    }
  }

  return files;
}

/**
 * A release's video files, each mapped to the episodes Riven would give it,
 * for Manual Scrape's Files step. An episode picked on its own takes the
 * release's only video file, whatever it's called. A file Riven can't place,
 * that would go to an episode other than the ones given, or to one a bigger
 * file goes to, is left unmapped.
 */
export function proposeFileMapping(
  files: DebridFile[],
  episodes: MappableEpisode[],
): ManualScrapeFile[] {
  const positions = new Set(
    episodes.map(
      ({ seasonNumber, number }) =>
        `${seasonNumber.toString()}:${number.toString()}`,
    ),
  );
  const episodesByAbsoluteNumber = new Map(
    episodes.map((episode) => [episode.absoluteNumber, episode]),
  );
  const videoFiles = files.filter(
    ({ name }) =>
      VALID_FILE_EXTENSIONS.safeParse(path.extname(name).toLowerCase()).success,
  );
  const [onlyEpisode] = episodes;

  const proposedFiles = videoFiles.map((file): ManualScrapeFile => {
    const { seasonNumber, episodeNumbers } =
      onlyEpisode && episodes.length === 1 && videoFiles.length === 1
        ? {
            seasonNumber: onlyEpisode.seasonNumber,
            episodeNumbers: [onlyEpisode.number],
          }
        : mapFile(file, positions, episodesByAbsoluteNumber);

    return {
      path: file.path,
      name: file.name,
      size: file.size,
      seasonNumber,
      episodeNumbers,
    };
  });

  return unmapSmallerDuplicates(proposedFiles).toSorted(compareFiles);
}
