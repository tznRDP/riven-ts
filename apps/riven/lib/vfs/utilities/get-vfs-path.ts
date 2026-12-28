import type { FileSystemEntry } from "@repo/util-plugin-sdk/dto/entities";

/**
 * Where an entry's file is in the VFS.
 *
 * @example "/movies/Inception (2010) {tmdb-27205}/Inception (2010) {tmdb-27205}.mkv"
 */
export const getVfsPath = ({
  baseDirectory,
  path,
}: Pick<FileSystemEntry, "baseDirectory" | "path">) =>
  `/${baseDirectory}/${path}`;
