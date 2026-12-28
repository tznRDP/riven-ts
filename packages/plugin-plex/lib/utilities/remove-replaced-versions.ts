import { DataSourceHTTPError } from "@repo/util-plugin-sdk";
import { DateTime } from "@repo/util-plugin-sdk/helpers/dates";

import path from "node:path";
import { setTimeout } from "node:timers/promises";

import type { PlexAPI } from "../datasource/plex.datasource.ts";
import type { LibraryItem } from "../schemas/library-items-response.schema.ts";
import type { ReplacedFile } from "@repo/util-plugin-sdk/schemas/events/media-item.files-replaced.event";

/** When to look in Plex, in milliseconds after the files were replaced */
interface Schedule {
  /** Plex needs a moment to scan the new files, and longer when it's busy */
  checks: number[];
  /** When to have Plex scan them again, if it doesn't have them by then */
  rescan: number;
}

const defaultSchedule: Schedule = {
  checks: [10, 30, 60, 120, 300, 600].map((seconds) => seconds * 1000),
  rescan: 60 * 1000,
};

/** Either Plex doesn't have the new file yet, or there's nothing to remove */
const notListed = "Plex has no other version next to the new file";

/** Plex answered that it didn't remove a version, which it'd do for others too */
class VersionNotRemovedError extends Error {
  public override name = "VersionNotRemovedError";
}

const getFolder = ({ path: filePath }: ReplacedFile) =>
  path.posix.dirname(filePath);

async function removeVersion(
  plexAPI: PlexAPI,
  ratingKey: string,
  versionId: number,
) {
  try {
    await plexAPI.removeVersion(ratingKey, versionId);
  } catch (error) {
    if (!(error instanceof DataSourceHTTPError)) {
      throw error;
    }

    // It's gone already, like when Plex emptied its trash in the meantime
    if (error.response.status !== 404) {
      throw new VersionNotRemovedError(error.message, { cause: error });
    }
  }
}

/**
 * Removes the version with a replaced file from Plex, once it's certain that
 * it's the right one and that nothing gets lost:
 *
 * - The version is nothing but the file that was replaced.
 * - Plex can't find that file anymore. It'd delete the file along with the
 *   version otherwise, and where Riven's files are merged with others, another
 *   one can be in its place.
 * - The same movie or episode has the new file as well, and Plex can open it.
 *
 * @param items The movies or episodes with more than one version
 * @returns Why that can't be done yet, or `null` if there's nothing left to do
 */
async function settleFile(
  plexAPI: PlexAPI,
  file: ReplacedFile,
  items: LibraryItem[],
) {
  const newFile = plexAPI.getPlexPath(file.path);
  const oldFile = plexAPI.getPlexPath(file.previousPath);

  const item = items.find(({ Media }) =>
    Media.some(({ Part }) => Part.some((part) => part.file === newFile)),
  );

  if (!item) {
    return notListed;
  }

  const versions = await plexAPI.getVersions(item.ratingKey);
  const oldVersions = versions.filter(
    ({ Part }) => Part.length === 1 && Part[0]?.file === oldFile,
  );

  if (oldVersions.length === 0) {
    return null;
  }

  // Riven can have gone back to it in the meantime, so there's nothing to wait for
  if (oldVersions.some(({ Part }) => Part[0]?.exists !== false)) {
    plexAPI.logger.info(
      `Left the old version in Plex, as its file is still there: ${path.basename(oldFile)}`,
    );

    return null;
  }

  const canOpenNewFile = versions.some(({ Part }) =>
    Part.some(
      (part) => part.file === newFile && part.exists && part.accessible,
    ),
  );

  if (!canOpenNewFile) {
    return "Plex can't open the new file";
  }

  for (const { id } of oldVersions) {
    await removeVersion(plexAPI, item.ratingKey, id);
  }

  plexAPI.logger.info(
    `Removed the old version from Plex, as Riven replaced its file: ${path.basename(oldFile)}`,
  );

  return null;
}

/** Plex can be away for a moment, like while it restarts, so that's a reason to look again later */
const getReason = (error: unknown) => {
  if (error instanceof VersionNotRemovedError) {
    throw error;
  }

  return String(error);
};

/**
 * Settles the files that can be.
 *
 * @returns The other files, with why they can't be settled yet
 * @throws {VersionNotRemovedError} If Plex doesn't remove a version
 */
async function settleFiles(plexAPI: PlexAPI, files: ReplacedFile[]) {
  const unsettled = new Map<ReplacedFile, string>();
  const [firstFile] = files;

  if (!firstFile) {
    return unsettled;
  }

  const items = await plexAPI
    .getItemsWithSeveralVersions(
      getFolder(firstFile),
      firstFile.path.startsWith("/movies/") ? "movie" : "episode",
    )
    .catch(getReason);

  for (const file of files) {
    const reason =
      typeof items === "string"
        ? items
        : await settleFile(plexAPI, file, items).catch(getReason);

    if (reason !== null) {
      unsettled.set(file, reason);
    }
  }

  return unsettled;
}

/** Has Plex scan the folders of files again, in case it missed the new ones the first time */
async function rescanFiles(plexAPI: PlexAPI, files: ReplacedFile[]) {
  for (const folder of new Set(files.map((file) => getFolder(file)))) {
    try {
      await plexAPI.updateSection(folder);
    } catch (error) {
      plexAPI.logger.debug(
        `Couldn't have Plex scan ${folder} again: ${String(error)}`,
      );
    }
  }
}

/** Looks in Plex until every file is settled or the time is up, and returns the files that aren't settled by then */
async function settleFilesInTime(
  plexAPI: PlexAPI,
  files: ReplacedFile[],
  replacedAt: number,
  { checks, rescan }: Schedule,
) {
  const getTimePassed = () => DateTime.utc().toMillis() - replacedAt;

  let unsettled = new Map(files.map((file) => [file, notListed]));
  let isRescanned = false;

  for (const [index, check] of checks.entries()) {
    const nextCheck = checks[index + 1];

    // Files that had to wait their turn only need the latest check that's due
    if (nextCheck !== undefined && getTimePassed() >= nextCheck) {
      continue;
    }

    await setTimeout(Math.max(0, check - getTimePassed()));

    unsettled = await settleFiles(plexAPI, [...unsettled.keys()]);

    if (unsettled.size === 0) {
      break;
    }

    if (!isRescanned && getTimePassed() >= rescan) {
      isRescanned = true;

      await rescanFiles(plexAPI, [...unsettled.keys()]);
    }
  }

  return unsettled;
}

/**
 * Removes the old version of a movie or episodes from Plex once Plex has the
 * new one. Plex keeps it otherwise, as unavailable, until its trash is emptied.
 * The movie or episode itself stays, and so does whether it's watched.
 *
 * @param files The files that were replaced, all of the same movie or show
 * @param replacedAt When they were, in milliseconds since the Unix epoch
 */
export async function removeReplacedVersions(
  plexAPI: PlexAPI,
  files: ReplacedFile[],
  replacedAt: number,
  schedule = defaultSchedule,
) {
  const { logger } = plexAPI;

  try {
    const unsettled = await settleFilesInTime(
      plexAPI,
      files,
      replacedAt,
      schedule,
    );

    for (const [{ previousPath }, reason] of unsettled) {
      logger.log(
        reason === notListed ? "verbose" : "info",
        `Left Plex as it is for ${path.basename(previousPath)}, which Riven replaced: ${reason}`,
      );
    }
  } catch (error) {
    if (!(error instanceof VersionNotRemovedError)) {
      throw error;
    }

    logger.warn(
      `Plex didn't remove the old version of a file that Riven replaced, so it stays there. Is "Allow media deletion" on in Plex's library settings? ${error.message}`,
    );
  }
}
