import {
  formatEpisodeNumbers,
  formatEpisodePosition,
  parseEpisodeNumbers,
} from "./episode-numbers.ts";

/** A file of a release as the Files step shows it, with what's typed for it */
export interface FileRow {
  path: string;
  name: string;
  size: number;
  season: string;
  episodes: string;
}

/** An episode that a manual scrape can give a file to */
export interface MappableEpisode {
  seasonNumber: number;
  number: number;
}

/** A file mapped to its episodes, ready for Riven */
export interface MappedFile {
  path: string;
  seasonNumber: number;
  episodeNumbers: number[];
}

/** What's wrong with a row, or what it maps its file to. Neither: it's left out. */
export interface RowCheck {
  error?: string;
  mapping?: MappedFile;
}

/** The rows for a release's files, as Riven mapped them */
export function toFileRows(
  files: {
    path: string;
    name: string;
    size: number;
    seasonNumber: number | null;
    episodeNumbers: number[];
  }[],
): FileRow[] {
  return files.map(({ path, name, size, seasonNumber, episodeNumbers }) => ({
    path,
    name,
    size,
    season: seasonNumber?.toString() ?? "",
    episodes: formatEpisodeNumbers(episodeNumbers),
  }));
}

function checkRow(
  row: FileRow,
  knownPositions: Set<string>,
  takenPositions: Set<string>,
  title: string,
): RowCheck {
  const season = row.season.trim();
  const episodes = row.episodes.trim();

  if (!season && !episodes) {
    return {};
  }

  if (!season) {
    return { error: "Add the season" };
  }

  if (!episodes) {
    return { error: "Add the episode" };
  }

  if (!/^\d+$/u.test(season)) {
    return { error: "The season is a number" };
  }

  const episodeNumbers = parseEpisodeNumbers(episodes);

  if (!episodeNumbers) {
    return { error: "Episodes are numbers, like 5 or 22-23" };
  }

  const seasonNumber = Number(season);
  const positions = episodeNumbers.map((episodeNumber) =>
    formatEpisodePosition(seasonNumber, episodeNumber),
  );

  for (const position of positions) {
    if (!knownPositions.has(position)) {
      return { error: `${position} isn't part of "${title}"` };
    }

    if (takenPositions.has(position)) {
      return { error: `${position} already has a file above` };
    }
  }

  for (const position of positions) {
    takenPositions.add(position);
  }

  return { mapping: { path: row.path, seasonNumber, episodeNumbers } };
}

/**
 * Checks what's typed for each file: a season and its episodes that the
 * scrape covers, each given one file only. A row with nothing typed leaves
 * its file out.
 *
 * @param title What's being scraped, for the messages
 * @returns Each row's check, the files mapped, and the episodes left without a file
 */
export function checkFileRows(
  rows: FileRow[],
  episodes: MappableEpisode[],
  title: string,
) {
  const knownPositions = new Set(
    episodes.map(({ seasonNumber, number }) =>
      formatEpisodePosition(seasonNumber, number),
    ),
  );
  const takenPositions = new Set<string>();
  const checks = rows.map((row) =>
    checkRow(row, knownPositions, takenPositions, title),
  );

  return {
    checks,
    mappedFiles: checks.flatMap(({ mapping }) => (mapping ? [mapping] : [])),
    episodesWithoutFile: episodes.filter(
      ({ seasonNumber, number }) =>
        !takenPositions.has(formatEpisodePosition(seasonNumber, number)),
    ),
  };
}
